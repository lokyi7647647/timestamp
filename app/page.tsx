import Image from "next/image";
import Link from "next/link";
import heroBg from "@/public/hero-sky.jpg";
import { HeroDemo } from "@/components/hero-demo";
import { APP_NAME, LIMITS, PRO_PLAN } from "@/lib/config";

// No sign-in yet: both go straight to the dashboard.
const SIGN_UP = "/app";
const SIGN_IN = "/app";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      <Hero />
      <HowItWorks />
      <Pricing />
      <Footer />
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

function Hero() {
  return (
    <section className="relative overflow-clip bg-[#3f7fb8]">
      {/*
        The painting is decoration, not the subject. A blurred wash of it
        fills the whole hero; on top, the painting itself is shown as large
        as fits without cropping or stretching, its edges feathered into the
        wash.
      */}
      <Image
        src={heroBg}
        alt=""
        fill
        sizes="480px"
        className="scale-110 object-cover blur-3xl"
      />
      <div aria-hidden className="pointer-events-none absolute inset-0 flex justify-center [container-type:size]">
        <div className="hero-painting relative h-[min(100cqh,125cqw)] w-[min(100cqw,80cqh)]">
          <Image
            src={heroBg}
            alt=""
            fill
            priority
            quality={90}
            placeholder="blur"
            sizes="(min-width: 768px) 1200px, 100vw"
            className="object-cover"
          />
        </div>
      </div>
      {/*
        Tint the whole scene so it sits back, and darken the sky behind the
        headline and the field behind the corner notes so white text reads.
      */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgb(6_18_40/0.66),rgb(6_18_40/0.4)_34%,rgb(6_18_40/0.22)_55%,rgb(30_18_4/0.25)_75%,rgb(30_18_4/0.55))]"
      />

      <Nav />

      <div className="relative z-10 mx-auto max-w-4xl px-6 pt-14 text-center md:pt-20">
        <h1 className="font-serif text-[clamp(3.25rem,8vw,6.75rem)] leading-[0.92] tracking-[-0.02em] text-white [text-shadow:0_2px_24px_rgb(0_0_0/0.25)]">
          Find any moment
          <br />
          <em className="italic">in any video.</em>
        </h1>
        <p className="mx-auto mt-6 max-w-md text-[15px] leading-relaxed text-white/85 md:text-base">
          Describe what you&apos;re looking for in plain English. {APP_NAME}{" "}
          returns every matching timestamp, with a confidence score.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={SIGN_UP}
            className="group inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-medium text-foreground shadow-lg shadow-black/10 transition hover:bg-white/90"
          >
            Get started free
            <ArrowRight className="transition group-hover:translate-x-0.5" />
          </Link>
          <a
            href="#demo"
            className="inline-flex h-11 items-center gap-2 rounded-full border border-white/35 bg-white/15 px-5 text-sm font-medium text-white backdrop-blur-md transition hover:bg-white/25"
          >
            <span className="grid size-5 place-items-center rounded-full bg-white text-foreground">
              <PlayIcon />
            </span>
            Watch demo
          </a>
        </div>
      </div>

      {/* Stage: artwork with the interactive demo on top */}
      <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-[120px] md:px-6 md:pb-44 md:pt-[150px]">

        <div id="demo" className="relative z-10 scroll-mt-24">
          <HeroDemo />
        </div>

        {/* bottom corners */}
        <div className="absolute bottom-12 left-6 hidden md:block xl:left-10">
          <span className="block h-px w-8 bg-white/60" />
          <p className="mt-4 text-sm leading-snug text-white [text-shadow:0_1px_8px_rgb(0_0_0/0.4)]">
            Works with YouTube links
            <br />
            and your own uploads.
          </p>
          <div className="mt-4 flex gap-2">
            <span className="glass grid size-9 place-items-center rounded-full">
              <YoutubeIcon />
            </span>
            <span className="glass grid size-9 place-items-center rounded-full">
              <UploadIcon />
            </span>
          </div>
        </div>

        <div className="absolute bottom-12 right-6 hidden text-right md:block xl:right-10">
          <SparkIcon className="ml-auto text-white" />
          <p className="mt-4 text-sm leading-snug text-white [text-shadow:0_1px_8px_rgb(0_0_0/0.4)]">
            Less scrubbing.
            <br />
            More finding.
          </p>
        </div>
      </div>
    </section>
  );
}

function Nav() {
  return (
    <header className="relative z-20 mx-auto flex max-w-6xl items-center justify-between px-6 pt-6 xl:px-10">
      <Link href="/" className="text-lg font-semibold tracking-tight text-white">
        {APP_NAME}
        <sup className="ml-0.5 text-[10px] font-normal">°</sup>
      </Link>

      <nav className="hidden items-center gap-1 rounded-full border border-white/20 bg-white/10 p-1 text-sm text-white/85 backdrop-blur-md md:flex">
        {[
          ["How it works", "#how"],
          ["Pricing", "#plan"],
        ].map(([label, href]) => (
          <a
            key={href}
            href={href}
            className="rounded-full px-4 py-1.5 transition hover:bg-white/20 hover:text-white"
          >
            {label}
          </a>
        ))}
      </nav>

      <div className="flex items-center gap-2">
        <Link
          href={SIGN_IN}
          className="hidden px-3 py-2 text-sm text-white/85 hover:text-white sm:block"
        >
          Sign in
        </Link>
        <Link
          href={SIGN_UP}
          className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800"
        >
          Get started
          <ArrowUpRight />
        </Link>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Sections below the fold                                             */
/* ------------------------------------------------------------------ */

function SectionHeading({
  eyebrow,
  title,
  italic,
}: {
  eyebrow: string;
  title: string;
  italic: string;
}) {
  return (
    <div className="text-center">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-ink">
        {eyebrow}
      </p>
      <h2 className="mt-4 font-serif text-5xl leading-[0.95] tracking-[-0.01em] md:text-6xl">
        {title} <em className="italic">{italic}</em>
      </h2>
    </div>
  );
}

function HowItWorks() {
  const steps = [
    {
      title: "Add a video",
      body: `Paste a YouTube link (up to ${LIMITS.youtubeMaxMinutes} minutes) or upload a file (up to ${LIMITS.uploadMaxMinutes} minutes).`,
    },
    {
      title: "Describe the moment",
      body: "“When the host laughs at the cat”, “the part about pricing”. Write it the way you’d say it.",
    },
    {
      title: "Jump right to it",
      body: "Every match comes back with a timestamp and a confidence score. Click one and the player seeks there.",
    },
  ];

  return (
    <section id="how" className="scroll-mt-8 px-6 pb-24 pt-14 md:pb-32 md:pt-20">
      <div className="mx-auto max-w-5xl">
        <SectionHeading eyebrow="How it works" title="Three steps," italic="no scrubbing." />
        <ol className="mt-16 grid gap-6 md:grid-cols-3">
          {steps.map((step, i) => (
            <li
              key={step.title}
              className="rounded-3xl border border-black/5 bg-white p-7 shadow-[0_18px_40px_-28px_rgb(30_45_70/0.35)]"
            >
              <span className="font-serif text-4xl italic text-ink">
                0{i + 1}
              </span>
              <h3 className="mt-6 text-lg font-medium">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-500">
                {step.body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Pricing() {
  const free = [
    `${LIMITS.videosPerDay} new videos a day`,
    "Unlimited searches on your videos",
    `YouTube videos up to ${LIMITS.youtubeMaxMinutes} minutes`,
    `Uploads up to ${LIMITS.uploadMaxMinutes} min / ${LIMITS.uploadMaxMb} MB`,
    `${LIMITS.uploadFormats.join(", ")} supported`,
  ];
  const pro = [
    `${PRO_PLAN.videosPerDay} new videos a day`,
    "Unlimited searches on your videos",
    `YouTube videos up to ${PRO_PLAN.youtubeMaxMinutes / 60} hours`,
    `Uploads up to ${PRO_PLAN.uploadMaxMinutes} min / ${PRO_PLAN.uploadMaxMb / 1000} GB`,
    `${LIMITS.uploadFormats.join(", ")} supported`,
  ];

  return (
    <section className="bg-paper px-6 pb-24 pt-14 md:pb-32 md:pt-20">
      <div className="relative mx-auto max-w-5xl">
        {/*
          Where the Pricing link lands: from just above the "Pricing" heading to
          just below the plans, so all of it shows. On a screen too short for
          that, a screen's height ending just below the plans, so they still
          show in full.
        */}
        <span
          id="plan"
          aria-hidden
          className="pointer-events-none absolute -bottom-10 left-0 h-[min(calc(100%+4rem),100svh)] w-px"
        />
        <SectionHeading eyebrow="Pricing" title="Stop scrubbing." italic="Start finding." />
        <p className="mx-auto mt-6 max-w-md text-center text-[15px] leading-relaxed text-zinc-500">
          Start free, no card needed. Pro is for people who search long videos
          every day.
        </p>

        <div className="mx-auto mt-14 grid max-w-[880px] gap-6 md:grid-cols-2">
          <PlanCard
            name="Free"
            price="$0"
            description="Everything you need to find any moment in your videos."
            cta={{ label: "Start free", href: SIGN_UP }}
            features={free}
          />
          <PlanCard
            name="Pro"
            badge="Coming soon"
            price={`$${PRO_PLAN.priceUsdPerMonth}`}
            description="Longer videos and higher daily limits for heavy users."
            cta={{ label: "Join the waitlist", href: `${SIGN_UP}?plan=pro` }}
            features={pro}
            highlight
          />
        </div>
      </div>
    </section>
  );
}

function PlanCard({
  name,
  badge,
  price,
  description,
  cta,
  features,
  highlight = false,
}: {
  name: string;
  badge?: string;
  price: string;
  description: string;
  cta: { label: string; href: string };
  features: string[];
  highlight?: boolean;
}) {
  return (
    <div className="flex flex-col rounded-[34px] bg-white p-2 shadow-[0_40px_70px_-40px_rgb(30_45_70/0.45)] ring-1 ring-black/[0.04]">
      <div
        className={`relative overflow-hidden rounded-[28px] px-7 pb-7 pt-6 ${
          highlight ? "bg-[#edf1f7]" : "bg-[#eeeef0]"
        }`}
      >
        {highlight && (
          <>
            {/* soft ink glow, after the hero artwork */}
            <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-ink-soft/70 blur-3xl" />
            <div aria-hidden className="pointer-events-none absolute -right-6 -top-10 size-36 rounded-full bg-ink/60 blur-2xl" />
            <div aria-hidden className="pointer-events-none absolute -bottom-20 -right-10 size-56 rounded-full bg-[#a9c4e6]/80 blur-3xl" />
          </>
        )}

        <div className="relative">
          <p className="flex items-center gap-2 text-lg text-foreground">
            {name}
            {badge && (
              <span className="rounded-full bg-white/70 px-2.5 py-0.5 text-[11px] font-medium text-ink backdrop-blur">
                {badge}
              </span>
            )}
          </p>
          <p className="mt-8 flex items-baseline gap-1.5">
            <span className="text-6xl font-semibold tracking-[-0.03em]">{price}</span>
            <span className="text-sm text-zinc-600">/month</span>
          </p>
          <p className="mt-3 max-w-[18rem] text-[15px] leading-relaxed text-zinc-600">{description}</p>
          <Link
            href={cta.href}
            className="mt-8 flex h-12 w-full items-center justify-center rounded-full bg-linear-to-b from-zinc-700 to-zinc-950 text-[15px] font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.15),0_8px_20px_-10px_rgb(0_0_0/0.6)] transition hover:from-zinc-600 hover:to-zinc-900"
          >
            {cta.label}
          </Link>
        </div>
      </div>

      <ul className="space-y-4 px-7 pb-7 pt-6 text-[15px] text-zinc-700">
        {features.map((item) => (
          <li key={item} className="flex items-center gap-3">
            <CheckIcon />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Footer() {
  return (
    <footer className="mt-auto border-t border-black/5 px-6 py-10">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 text-sm text-zinc-500 sm:flex-row">
        <span className="font-medium text-foreground">
          {APP_NAME}
          <sup className="ml-0.5 text-[9px] font-normal">°</sup>
        </span>
        <span>
          Find any moment in any video.
        </span>
      </div>
    </footer>
  );
}

/* ------------------------------------------------------------------ */
/* Icons                                                               */
/* ------------------------------------------------------------------ */

type IconProps = { className?: string };

function ArrowRight({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" className={`size-4 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d="M3 8h10M9 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ArrowUpRight({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" className={`size-3.5 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d="M5 11l6-6M6 5h5v5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 16 16" className="ml-px size-2.5" fill="currentColor" aria-hidden>
      <path d="M4 2.5v11l9-5.5z" />
    </svg>
  );
}

function SparkIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={`size-5 ${className}`} fill="currentColor" aria-hidden>
      <path d="M12 1c.4 5.6 4.4 10.6 11 11-6.6.4-10.6 5.4-11 11-.4-5.6-4.4-10.6-11-11 6.6-.4 10.6-5.4 11-11z" />
    </svg>
  );
}

function YoutubeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
      <path d="M10 9.5v5l4.5-2.5z" fill="currentColor" stroke="none" />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M4.5 15v3.5a1.5 1.5 0 001.5 1.5h12a1.5 1.5 0 001.5-1.5V15" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-[22px] shrink-0 text-zinc-600" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="9.25" />
      <path d="M8 12.3l2.6 2.6L16 9.5" />
    </svg>
  );
}
