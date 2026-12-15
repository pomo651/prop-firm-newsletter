"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { desk } from "@/desk/supabase";

// Tea room voice (PRD ROOM-3/4/7, ARCHITECTURE.md §1): audio-only WebRTC
// mesh, signalling over the `desk:tea` broadcast channel, Google's public
// STUN server, no TURN. The member with the smaller user id makes the offer,
// so each pair connects exactly once.

export const TEA_CAP = 8;
const ICE = [{ urls: "stun:stun.l.google.com:19302" }];

type Signal =
  | { kind: "offer" | "answer"; from: string; to: string; sdp: RTCSessionDescriptionInit }
  | { kind: "ice"; from: string; to: string; candidate: RTCIceCandidateInit };

type Peer = { pc: RTCPeerConnection; audio: HTMLAudioElement; analyser: AnalyserNode | null; pendingIce: RTCIceCandidateInit[] };

export class TeaVoice {
  private channel: RealtimeChannel | null = null;
  private peers = new Map<string, Peer>();
  private retries = new Map<string, number>();
  private ctx = new AudioContext();
  private mine: AnalyserNode;
  private buf = new Uint8Array(512);
  muted = false;

  constructor(
    private userId: string,
    private stream: MediaStream,
    private onCount: (n: number) => void,
  ) {
    this.mine = this.analyse(stream);
  }

  async join() {
    const ch = desk().channel("desk:tea", { config: { presence: { key: this.userId }, broadcast: { self: false } } });
    ch.on("broadcast", { event: "signal" }, ({ payload }) => this.onSignal(payload as Signal));
    ch.on("presence", { event: "sync" }, () => this.syncMembers());
    this.channel = ch;
    await new Promise<void>((resolve) => ch.subscribe((s) => s === "SUBSCRIBED" && resolve()));
    await ch.track({ at: Date.now() });
  }

  leave() {
    for (const id of [...this.peers.keys()]) this.drop(id);
    this.channel?.untrack();
    if (this.channel) desk().removeChannel(this.channel);
    this.channel = null;
    this.stream.getTracks().forEach((t) => t.stop());
    this.ctx.close();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    this.stream.getAudioTracks().forEach((t) => (t.enabled = !muted));
  }

  /** Connection state per peer, for automated checks. */
  debug() {
    return [...this.peers.entries()].map(([id, p]) => ({ id: id.slice(0, 8), state: p.pc.connectionState, audio: !!p.audio.srcObject }));
  }

  /** Mic level of me and of each peer, 0..1, for the speaking rings. */
  levels(): { me: number; others: Map<string, number> } {
    const others = new Map<string, number>();
    for (const [id, p] of this.peers) others.set(id, p.analyser ? this.level(p.analyser) : 0);
    return { me: this.muted ? 0 : this.level(this.mine), others };
  }

  private level(a: AnalyserNode) {
    a.getByteTimeDomainData(this.buf);
    let sum = 0;
    for (const v of this.buf) sum += (v - 128) ** 2;
    return Math.min(1, Math.sqrt(sum / this.buf.length) / 18);
  }

  private analyse(stream: MediaStream) {
    const a = this.ctx.createAnalyser();
    a.fftSize = 512;
    this.ctx.createMediaStreamSource(stream).connect(a);
    return a;
  }

  private syncMembers() {
    const ids = Object.keys(this.channel?.presenceState() ?? {});
    this.onCount(ids.length);
    for (const id of ids) {
      if (id === this.userId || this.peers.has(id)) continue;
      if (this.userId < id) this.call(id);
    }
    for (const id of [...this.peers.keys()]) if (!ids.includes(id)) this.drop(id);
  }

  private peer(id: string): Peer {
    let p = this.peers.get(id);
    if (p) return p;
    const pc = new RTCPeerConnection({ iceServers: ICE });
    this.stream.getTracks().forEach((t) => pc.addTrack(t, this.stream));
    const audio = new Audio();
    audio.autoplay = true;
    p = { pc, audio, analyser: null, pendingIce: [] };
    const peer = p;
    pc.ontrack = (e) => {
      audio.srcObject = e.streams[0];
      audio.play().catch(() => {});
      peer.analyser = this.analyse(e.streams[0]);
    };
    pc.onicecandidate = (e) => e.candidate && this.send({ kind: "ice", from: this.userId, to: id, candidate: e.candidate.toJSON() });
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") this.retries.delete(id);
      if (pc.connectionState === "failed") this.retry(id);
    };
    this.peers.set(id, p);
    return p;
  }

  private async call(id: string) {
    const { pc } = this.peer(id);
    await pc.setLocalDescription(await pc.createOffer());
    this.send({ kind: "offer", from: this.userId, to: id, sdp: pc.localDescription!.toJSON() });
  }

  private async onSignal(s: Signal) {
    if (s.to !== this.userId) return;
    const p = this.peer(s.from);
    const { pc } = p;
    if (s.kind === "ice") {
      // Candidates can arrive before the description they belong to.
      if (pc.remoteDescription) await pc.addIceCandidate(s.candidate).catch(() => {});
      else p.pendingIce.push(s.candidate);
      return;
    }
    await pc.setRemoteDescription(s.sdp);
    for (const c of p.pendingIce.splice(0)) await pc.addIceCandidate(c).catch(() => {});
    if (s.kind === "offer") {
      await pc.setLocalDescription(await pc.createAnswer());
      this.send({ kind: "answer", from: this.userId, to: s.from, sdp: pc.localDescription!.toJSON() });
    }
  }

  // A failed pair is dropped; the caller calls again (3 tries, 3s apart) while both are still in the room.
  private retry(id: string) {
    this.drop(id);
    const n = (this.retries.get(id) ?? 0) + 1;
    this.retries.set(id, n);
    if (this.userId > id || n > 3) return;
    setTimeout(() => {
      const here = Object.keys(this.channel?.presenceState() ?? {}).includes(id);
      if (here && !this.peers.has(id)) this.call(id);
    }, 3000);
  }

  private drop(id: string) {
    const p = this.peers.get(id);
    if (!p) return;
    p.pc.close();
    p.audio.srcObject = null;
    this.peers.delete(id);
  }

  private send(s: Signal) {
    this.channel?.send({ type: "broadcast", event: "signal", payload: s });
  }
}
