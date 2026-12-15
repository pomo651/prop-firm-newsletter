import Image from "next/image";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { DeskHeader } from "@/desk/components/DeskHeader";
import { FloorDemo } from "@/desk/home/FloorDemo";
import { RoomTabs } from "@/desk/home/RoomTabs";

// Trading Desk landing (PRD §1), in the Funded Tape home style (DESIGN.md §7). Two problems:
// trading alone, and not keeping your own rules (the main one). The floor is the live
// engine with made-up people; every other picture is a product screenshot with made-up data.
const STEPS = [
  { img: "/deskhq/home/phone-log.png", alt: "Logging a trade", title: "Log every trade", text: "Screenshot, voice or typed, in seconds. Planned or not locks when you save." },
  { img: "/deskhq/home/phone-stop.png", alt: "Checking rules before stopping work", title: "Check your rules", text: "Before you stop work, mark every rule kept or broken. Every day, no skipping." },
  { img: "/deskhq/home/phone-month.png", alt: "Journal month view on a phone", title: "See the pattern", text: "Your journal by day and month: every trade, planned or not, every ✓ and ✗ day." },
];

export default function DeskHome() {
  return (
    <>
      <DeskHeader />
      <main className="dq-home">
        <section className="dq-home-wrap dq-home-hero">
          <div className="hero-card">
            <div className="eyebrow">Trading Desk · free</div>
            <h1>Trading alone? Breaking your own rules?</h1>
            <p>
              An online office for independent traders. Work next to other traders, check yourself against <b>your own rules</b> every day, and turn consistency into a streak.
            </p>
            <div className="cta">
              <Link className="btn primary" href="/desk/office">Go to the office</Link>
              <a className="btn ghost" href="#streaks">See the streaks</a>
            </div>
          </div>
          <div className="dq-home-browser">
            <div className="bar"><i /><i /><i /><span>Funded Tape · Trading Desk</span></div>
            <FloorDemo />
          </div>
        </section>

        <section className="dq-home-sec">
          <div className="dq-home-wrap">
            <div className="dq-home-center">
              <p className="eyebrow">Why Trading Desk</p>
              <h2>Two problems. One office.</h2>
            </div>
            <div className="dq-home-pains">
              <div className="dq-home-pain">
                <h3>You trade alone</h3>
                <p>No one sees you start, no one sees you stop. Trading Desk gives you a desk on a floor of traders, a tea room for breaks and a meeting room to talk shop.</p>
              </div>
              <div className="dq-home-pain lead">
                <h3>You know your rules. You don&rsquo;t always keep them.</h3>
                <p>One unplanned trade, one rule bent &ldquo;just this once&rdquo;. Trading Desk makes you check every rule, every day, and counts the days you kept them.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="dq-home-sec">
          <div className="dq-home-wrap dq-home-center">
            <p className="eyebrow">The virtual room</p>
            <h2>Everything a trading office gives you, minus the commute.</h2>
            <RoomTabs />
            <div className="dq-home-why">
              <div><h3>A routine</h3><p>Clock in and out like a job.</p></div>
              <div><h3>Company</h3><p>Other traders are at their desks too.</p></div>
              <div><h3>A cat</h3><p>Tangerine wanders the office. She only speaks meow.</p></div>
            </div>
          </div>
        </section>

        <section className="dq-home-sec">
          <div className="dq-home-wrap dq-home-center">
            <p className="eyebrow">Log · Rules · Journal</p>
            <h2>Write your rules. Keep them every day.</h2>
            <p className="dq-home-lead narrow">
              Most traders know their rules. The hard part is following them every single day. Write up to 10 rules in your own words, and Trading Desk asks about each one at the end of every session.
            </p>
            <div className="dq-home-flow">
              {STEPS.map((s, i) => (
                <div className="dq-home-step" key={s.title}>
                  <div className="dq-home-phone"><Image src={s.img} alt={s.alt} width={390} height={844} /></div>
                  <div>
                    <h3><span className="dq-home-num">{i + 1}</span>{s.title}</h3>
                    <p>{s.text}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="dq-home-browser journal">
              <div className="bar"><i /><i /><i /><span>Funded Tape · Journal</span></div>
              <Image src="/deskhq/home/desk-month.png" alt="Journal, month view" width={1280} height={820} />
            </div>
            <p className="dq-home-caption">The journal: one dot per trade, filled when planned. ✓ when you kept your rules, ✗ when you didn&rsquo;t.</p>
          </div>
        </section>

        <section className="dq-home-wrap" id="streaks">
          <div className="hero-card dq-home-band">
            <div className="dq-home-grid2">
              <div>
                <div className="eyebrow">Streaks</div>
                <h2>Keep your rules. Keep your streak.</h2>
                <p className="dq-home-lead">Every day you only take planned trades and keep every rule is a ✓. Miss once and it starts over. That&rsquo;s the whole game.</p>
                <div className="dq-home-podium">
                  <div className="p2"><small>#2</small><b>9</b>Priya</div>
                  <div className="p1"><small>#1</small><b>12</b>Alex</div>
                  <div className="p3"><small>#3</small><b>7</b>Jordan</div>
                </div>
                <p className="dq-home-small">The public board ranks who keeps their rules the longest. Only names and streaks are shown.</p>
              </div>
              <div className="dq-home-bigstreak">
                <p className="eyebrow">Maya&rsquo;s current streak</p>
                <div className="n">4</div>
                <div className="sub">days in a row · best 9</div>
                <div className="dq-home-days" aria-label="Last 10 days">
                  <span>✓</span><span>✓</span><span>✓</span><span className="x">✗</span><span>✓</span><span className="off">S</span><span className="off">S</span><span>✓</span><span>✓</span><span className="today">✓</span>
                </div>
                <p className="dq-home-small">Nov 5: one unplanned trade broke it. Weekends don&rsquo;t count.</p>
                <p className="dq-note">#4 on the board today · 3 days to catch Jordan</p>
              </div>
            </div>
          </div>
        </section>

        <section className="dq-home-wrap dq-home-center dq-home-end">
          <h2>Your desk is waiting.</h2>
          <p className="dq-home-lead">Free. Sign in with Google and sit down.</p>
          <div className="cta">
            <Link className="btn primary" href="/desk/office">Go to the office</Link>
            <Link className="btn" href="/daily">Read today&apos;s edition</Link>
          </div>
        </section>
        <p className="dq-home-rule">
          No signals, no copy trading, no group trades. Everyone trades their own account and their own plan. Trading Desk is not investment advice.
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
