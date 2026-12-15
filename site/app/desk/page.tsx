import Image from "next/image";
import Link from "next/link";
import { Brand } from "@/desk/components/Nav";
import { FloorDemo } from "@/desk/home/FloorDemo";
import { HomeAccount } from "@/desk/home/HomeAccount";
import { RoomTabs } from "@/desk/home/RoomTabs";

// DeskHQ homepage (PRD §1). Two problems: trading alone, and not keeping your own
// rules (the main one). The floor is the live engine with made-up people; every
// other picture is a product screenshot with made-up data.
const STEPS = [
  { img: "/deskhq/home/phone-log.png", alt: "Logging a trade", title: "Log every trade", text: "Screenshot, voice or typed, in seconds. Planned or not locks when you save." },
  { img: "/deskhq/home/phone-stop.png", alt: "Checking rules before stopping work", title: "Check your rules", text: "Before you stop work, mark every rule kept or broken. Every day, no skipping." },
  { img: "/deskhq/home/phone-month.png", alt: "Journal month view on a phone", title: "See the pattern", text: "Your journal by day and month: every trade, planned or not, every ✓ and ✗ day." },
];

export default function HomePage() {
  return (
    <main className="dq-home">
      <div className="dq-home-hero">
        <div className="dq-home-wrap">
          <div className="dq-home-top">
            <Brand />
            <HomeAccount />
          </div>
          <h1>Trading alone? Breaking your own rules?</h1>
          <p className="dq-home-lead">
            DeskHQ is an online office for independent traders. Work next to other traders, check yourself against your own rules every day, and turn consistency into a streak.
          </p>
          <div className="dq-home-cta">
            <Link className="dq-btn primary big" href="/desk/office">Go to the office →</Link>
            <a className="dq-btn big" href="#streaks">🏆 See the streaks</a>
          </div>
          <div className="dq-home-browser">
            <div className="bar"><i /><i /><i /><span>deskhq · Office</span></div>
            <FloorDemo />
          </div>
        </div>
      </div>

      <section className="dq-home-sec">
        <div className="dq-home-wrap">
          <div className="dq-home-center">
            <p className="dq-home-eyebrow">Why DeskHQ</p>
            <h2>Two problems. One office.</h2>
          </div>
          <div className="dq-home-pains">
            <div className="dq-home-pain">
              <span className="ico" aria-hidden>🏠</span>
              <div>
                <h3>You trade alone</h3>
                <p>No one sees you start, no one sees you stop. DeskHQ gives you a desk on a floor of traders, a tea room for breaks and a meeting room to talk shop.</p>
              </div>
            </div>
            <div className="dq-home-pain main">
              <span className="ico" aria-hidden>📏</span>
              <div>
                <h3>You know your rules. You don&rsquo;t always keep them.</h3>
                <p>One unplanned trade, one rule bent &ldquo;just this once&rdquo;. DeskHQ makes you check every rule, every day, and counts the days you kept them.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="dq-home-sec sunk">
        <div className="dq-home-wrap">
          <div className="dq-home-center">
            <p className="dq-home-eyebrow">The virtual room</p>
            <h2>Everything a trading office gives you, minus the commute.</h2>
          </div>
          <RoomTabs />
          <div className="dq-home-why">
            <div><span className="ico" aria-hidden>⏰</span><div><h3>A routine</h3><p>Clock in and out like a job.</p></div></div>
            <div><span className="ico" aria-hidden>👥</span><div><h3>Company</h3><p>Other traders are at their desks too.</p></div></div>
            <div><span className="ico" aria-hidden>🐱</span><div><h3>A cat</h3><p>Tangerine wanders the office. She only speaks meow.</p></div></div>
          </div>
        </div>
      </section>

      <section className="dq-home-sec">
        <div className="dq-home-wrap dq-home-center">
          <p className="dq-home-eyebrow">Log · Rules · Journal</p>
          <h2>Write your rules. Keep them every day.</h2>
          <p className="dq-home-lead narrow">
            Most traders know their rules. The hard part is following them every single day. Write up to 10 rules in your own words, and DeskHQ asks about each one at the end of every session.
          </p>
          <div className="dq-home-flow">
            {STEPS.map((s, i) => (
              <div className="step" key={s.title}>
                <div className="dq-home-phone"><Image src={s.img} alt={s.alt} width={390} height={844} /></div>
                <div>
                  <h3><span className="num">{i + 1}</span>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="dq-home-browser journal">
            <div className="bar"><i /><i /><i /><span>deskhq · Journal</span></div>
            <Image src="/deskhq/home/desk-month.png" alt="Journal, month view" width={1280} height={820} />
          </div>
          <p className="dq-home-caption">The journal: one dot per trade, filled when planned. ✓ when you kept your rules, ✗ when you didn&rsquo;t.</p>
        </div>
      </section>

      <section className="dq-home-sec band" id="streaks">
        <div className="dq-home-wrap dq-home-grid2">
          <div>
            <p className="dq-home-eyebrow">Streaks</p>
            <h2>Keep your rules. Keep your streak.</h2>
            <p className="dq-home-lead">Every day you only take planned trades and keep every rule is a ✓. Miss once and it starts over. That&rsquo;s the whole game.</p>
            <div className="dq-home-podium">
              <div className="p2">🥈<b>9</b>Priya</div>
              <div className="p1">🥇<b>12</b>Alex</div>
              <div className="p3">🥉<b>7</b>Jordan</div>
            </div>
            <p className="dq-home-small">The public board ranks who keeps their rules the longest. Only names and streaks are shown.</p>
          </div>
          <div className="dq-home-bigstreak">
            <p className="dq-home-eyebrow">🔥 Maya&rsquo;s current streak</p>
            <div className="n">4</div>
            <div className="sub">days in a row · best 9</div>
            <div className="dq-home-days" aria-label="Last 10 days">
              <span>✓</span><span>✓</span><span>✓</span><span className="x">✗</span><span>✓</span><span className="off">S</span><span className="off">S</span><span>✓</span><span>✓</span><span className="today">✓</span>
            </div>
            <p className="dq-home-small">Nov 5: one unplanned trade broke it. Weekends don&rsquo;t count.</p>
            <p className="dq-note">#4 on the board today · 3 days to catch Jordan</p>
          </div>
        </div>
      </section>

      <section className="dq-home-sec">
        <div className="dq-home-wrap dq-home-center">
          <h2>Your desk is waiting.</h2>
          <p className="dq-home-lead">Free. Sign in with Google and sit down.</p>
          <div className="dq-home-cta center">
            <Link className="dq-btn primary big" href="/desk/office">Go to the office →</Link>
          </div>
        </div>
      </section>
      <footer className="dq-home-wrap dq-home-foot">
        No signals, no copy trading, no group trades. Everyone trades their own account and their own plan. DeskHQ is not investment advice.
      </footer>
    </main>
  );
}
