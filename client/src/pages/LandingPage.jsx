import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Compass,
  Globe,
  Plane,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { RouteConnector } from '../components/illustrations/TravelIllustrations';
import {
  AnimatedFlightHeroOverlay,
  EditorialPassportSvg,
  EditorialSuitcaseSvg,
  FlightDividerLine,
  HotAirBalloonSvg,
} from '../components/illustrations/TravelSkyDecor';
import { AnimatedCounter } from '../components/ui/AnimatedCounter';
import { SmartImage } from '../components/ui/SmartImage';
import { HERO_MEDIA } from '../data/destinations';

const PLATFORM_METRICS = [
  {
    value: 100,
    formatter: (n) => `${n}%`,
    label: 'Exact Math',
    detail: 'Every split adds up cleanly with zero rounding errors',
    bg: 'var(--bg-mint)',
  },
  {
    value: 8,
    formatter: (n) => String(n),
    label: 'Currencies',
    detail: 'Add foreign bills and convert them straight to INR',
    bg: 'var(--bg-apricot)',
  },
  {
    value: 0,
    formatter: (n) => `${n} paise`,
    label: 'Lost to Rounding',
    detail: 'We calculate every bill down to the single paisa',
    bg: 'var(--bg-sage)',
  },
  {
    value: 15,
    formatter: (n) => `Up to ${n}`,
    label: 'Fewest Payments',
    detail: 'Combines group debts into as few UPI transfers as possible',
    bg: 'var(--bg-slate)',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Create a trip',
    desc: 'Name your trip, set an optional group budget, and share a link with the friends coming along.',
    bg: 'var(--bg-mint)',
    Visual: EditorialSuitcaseSvg,
  },
  {
    step: '02',
    title: 'Add your expenses',
    desc: 'Log hotels, food, or rides as you go. Split them equally or enter custom amounts per person.',
    bg: 'var(--bg-blush)',
    Visual: EditorialPassportSvg,
  },
  {
    step: '03',
    title: 'Settle up over UPI',
    desc: 'See clearly who owes whom, copy or scan the recipient UPI details, and mark payments as paid.',
    bg: 'var(--bg-slate)',
    Visual: HotAirBalloonSvg,
  },
];

const PLATFORM_CAPABILITY_CHIPS = [
  '8 Currencies',
  'Live Group Updates',
  'Receipt Photo Scan',
  'PDF & CSV Reports',
];

export function LandingPage() {
  const heroRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '16%']);

  const scrollToSection = (event, sectionId) => {
    event.preventDefault();
    const target = document.getElementById(sectionId);
    if (!target) return;
    if (window.location.hash !== `#${sectionId}`) {
      window.history.replaceState(null, '', `#${sectionId}`);
    }
    const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - 92);
    if (typeof window.scrollTo === 'function') {
      window.scrollTo({
        top,
        behavior: 'auto',
      });
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-canvas)', color: 'var(--ink-primary)' }}>
      {/* Sticky Glassmorphism Navbar */}
      <header
        className="glass-panel landing-header"
        style={{
          position: 'fixed',
          top: 14,
          left: 16,
          right: 16,
          zIndex: 50,
          maxWidth: 1180,
          margin: '0 auto',
          padding: '9px 16px',
          borderRadius: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
        }}
      >
        <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          <span
            style={{
              width: 36,
              height: 36,
              borderRadius: 11,
              background: 'var(--btn-ink)',
              color: '#FFFFFF',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Compass size={19} />
          </span>
          <span
            className="landing-brand-text"
            style={{ fontFamily: 'var(--font-serif)', fontWeight: 700, fontSize: '1.22rem', whiteSpace: 'nowrap' }}
          >
            Trip Split
          </span>
        </Link>

        <nav
          aria-label="Landing navigation"
          style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap' }}
        >
          <a
            href="#how-it-works"
            className="landing-nav-anchors"
            onClick={(e) => scrollToSection(e, 'how-it-works')}
          >
            How It Works
          </a>
          <a
            href="#features"
            className="landing-nav-anchors"
            onClick={(e) => scrollToSection(e, 'features')}
          >
            Features
          </a>
          <Link
            to="/login"
            className="landing-cta-link"
            style={{
              padding: '8px 16px',
              borderRadius: 'var(--radius-pill)',
              fontWeight: 600,
              fontSize: '0.87rem',
              background: 'var(--surface-white)',
              border: '1px solid var(--border-subtle)',
              whiteSpace: 'nowrap',
            }}
          >
            Log in
          </Link>
          <Link
            to="/signup"
            className="landing-cta-link"
            style={{
              padding: '8px 18px',
              borderRadius: 'var(--radius-pill)',
              fontWeight: 700,
              fontSize: '0.87rem',
              background: 'var(--btn-ink)',
              color: '#FFFFFF',
              whiteSpace: 'nowrap',
              boxShadow: '0 8px 20px rgba(37, 99, 235, 0.28)',
            }}
          >
            Get Started
          </Link>
        </nav>
      </header>

      {/* Full-Screen Cinematic Travel Hero */}
      <section
        ref={heroRef}
        style={{
          position: 'relative',
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          padding: 'clamp(92px, 12vw, 116px) clamp(14px, 4vw, 20px) clamp(48px, 8vw, 72px)',
          overflow: 'hidden',
          background: '#091120',
        }}
      >
        {/* Parallax Decorative Travel Photography */}
        <motion.div
          style={{
            position: 'absolute',
            inset: '-8% 0',
            y: shouldReduceMotion ? 0 : bgY,
            zIndex: 0,
          }}
        >
          <SmartImage
            src={HERO_MEDIA.background}
            alt="Decorative scenic mountain road horizon"
            fallbackVariant="mountains"
            priority
            height="100%"
            style={{ height: '100%' }}
          />
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(118deg, rgba(7, 14, 28, 0.92) 0%, rgba(15, 29, 54, 0.76) 50%, rgba(28, 49, 86, 0.48) 100%)',
            }}
          />
        </motion.div>

        {/* Animated Airplane, Drifting Clouds, Dotted Flight Paths & Hot-Air Balloons */}
        <AnimatedFlightHeroOverlay />

        {/* Hero Foreground Container */}
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            maxWidth: 1180,
            width: '100%',
            margin: '0 auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 310px), 1fr))',
            gap: 'clamp(22px, 4vw, 36px)',
            alignItems: 'center',
          }}
        >
          {/* Left Typography + Primary CTAs */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            style={{ display: 'grid', gap: 20, color: '#FFFFFF' }}
          >
            <span
              className="glass-dark"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                width: 'fit-content',
                padding: '7px 14px',
                borderRadius: 9999,
                fontSize: '0.82rem',
                fontWeight: 600,
              }}
            >
              <Sparkles size={14} color="#F29B6E" />
              Shared trip expenses made clear
            </span>

            <h1
              className="editorial-heading"
              style={{
                fontSize: 'clamp(2.25rem, 5vw, 4.1rem)',
                color: '#FFFFFF',
                lineHeight: 1.08,
              }}
            >
              Split expenses.{' '}
              <strong style={{ color: '#F29B6E' }}>
                Keep things simple.
              </strong>
            </h1>

            <p
              style={{
                margin: 0,
                fontSize: '1.06rem',
                lineHeight: 1.65,
                color: 'rgba(241, 245, 249, 0.86)',
                maxWidth: 510,
              }}
            >
              Track who paid during your trip, split bills fairly, and settle up with your friends in just a few UPI payments.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 4 }}>
              <Link to="/signup" className="landing-cta-primary">
                Create Your Trip
                <ArrowRight size={18} />
              </Link>

              <a
                href="#features"
                className="glass-dark landing-cta-secondary"
                onClick={(e) => scrollToSection(e, 'features')}
              >
                Explore Features
              </a>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, paddingTop: 6 }}>
              {[
                'Plan your own way',
                'No rounding mistakes',
                'Easy UPI settle up',
              ].map((item) => (
                <span
                  key={item}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    color: 'rgba(255,255,255,0.9)',
                  }}
                >
                  <CheckCircle2 size={16} color="#34D399" />
                  {item}
                </span>
              ))}
            </div>
          </motion.div>

          {/* Right Travel Showcase + Clean Settlement Preview */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08 }}
            style={{ position: 'relative', display: 'grid', gap: 14 }}
          >
            <div
              className="framed-illustration photo-zoom-container"
              style={{
                borderRadius: 'var(--radius-xl)',
                boxShadow: 'var(--shadow-float)',
              }}
            >
              <SmartImage
                src={HERO_MEDIA.groupTravel}
                alt="Friends on a group trip"
                fallbackVariant="coastal"
                priority
                height={292}
              />
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'linear-gradient(180deg, transparent 48%, rgba(11, 18, 32, 0.88) 100%)',
                  pointerEvents: 'none',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  bottom: 16,
                  left: 16,
                  right: 16,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  color: '#FFFFFF',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.76rem', opacity: 0.88 }}>Group Expense Tracker</div>
                  <div style={{ fontFamily: 'var(--font-serif)', fontWeight: 700, fontSize: '1.12rem' }}>
                    One shared list — no messy spreadsheets
                  </div>
                </div>
                <span
                  style={{
                    background: 'var(--accent-terracotta)',
                    padding: '6px 12px',
                    borderRadius: 9999,
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  ₹27,600
                </span>
              </div>
            </div>

            {/* Clean Settlement Route Preview Card */}
            <div
              className="glass-panel"
              style={{
                borderRadius: 'var(--radius-lg)',
                padding: '14px 18px',
                display: 'grid',
                gap: 8,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.76rem',
                  color: 'var(--ink-secondary)',
                  fontWeight: 600,
                }}
              >
                <span>Suggested Settlement</span>
                <span style={{ color: 'var(--accent-success)' }}>4 friends · 2 payments</span>
              </div>
              <RouteConnector fromLabel="Meera" toLabel="Aarav · ₹3,150" />
            </div>
          </motion.div>
        </div>
      </section>

      {/* Glassmorphic Fintech Telemetry Strip */}
      <section
        id="metrics"
        style={{
          maxWidth: 1180,
          margin: '0 auto',
          padding: '64px 20px 24px',
        }}
      >
        <div className="landing-metrics-strip">
          {PLATFORM_METRICS.map((item, idx) => (
            <motion.div
              key={item.label}
              initial={shouldReduceMotion ? false : { y: 12 }}
              whileInView={{ y: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.35, delay: idx * 0.05 }}
              className="landing-metric-cell"
            >
              <div
                className="tabular-nums"
                style={{
                  fontFamily: 'var(--font-serif)',
                  fontWeight: 700,
                  fontSize: '2rem',
                  color: '#FFFFFF',
                  lineHeight: 1.1,
                }}
              >
                <AnimatedCounter value={item.value} formatter={item.formatter} />
              </div>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--accent-terracotta)' }}>
                {item.label}
              </div>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.48 }}>
                {item.detail}
              </p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Subtle Dotted Flight Divider */}
      <div style={{ maxWidth: 1180, margin: '10px auto 0', padding: '0 20px' }}>
        <FlightDividerLine />
      </div>

      {/* How It Works Section */}
      <section
        id="how-it-works"
        style={{
          maxWidth: 1180,
          margin: '0 auto',
          padding: '44px 20px 44px',
          scrollMarginTop: 92,
        }}
      >
        <motion.div
          initial={shouldReduceMotion ? false : { y: 12 }}
          whileInView={{ y: 0 }}
          viewport={{ once: true, amount: 0.05 }}
          transition={{ duration: 0.38 }}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: 16,
            marginBottom: 28,
          }}
        >
          <div>
            <span
              style={{
                fontSize: '0.78rem',
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'var(--accent-terracotta)',
              }}
            >
              How It Works
            </span>
            <h2 className="editorial-heading" style={{ fontSize: 'clamp(1.85rem, 3.1vw, 2.55rem)', marginTop: 6 }}>
              Easy expense tracking in <strong>three steps</strong>
            </h2>
          </div>
          <p style={{ margin: 0, maxWidth: 430, color: 'var(--ink-secondary)', fontSize: '0.94rem', lineHeight: 1.55 }}>
            You decide where and how you travel—Trip Split simply keeps track of what everyone paid and owes.
          </p>
        </motion.div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 270px), 1fr))',
            gap: 18,
          }}
        >
          {HOW_IT_WORKS_STEPS.map(({ step, title, desc, Visual }) => (
            <div
              key={step}
              className="landing-card-surface"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span
                  style={{
                    fontFamily: 'var(--font-serif)',
                    fontWeight: 700,
                    fontSize: '0.88rem',
                    padding: '4px 11px',
                    borderRadius: 9999,
                    background: 'var(--bg-canvas)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--accent-terracotta)',
                  }}
                >
                  Step {step}
                </span>
                <Visual size={44} />
              </div>
              <h3 className="editorial-heading" style={{ fontSize: '1.22rem', fontWeight: 700 }}>
                {title}
              </h3>
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-secondary)', lineHeight: 1.58 }}>
                {desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Feature Showcase */}
      <section
        id="features"
        style={{
          maxWidth: 1180,
          margin: '0 auto',
          padding: '44px 20px 88px',
          scrollMarginTop: 92,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: 16,
            marginBottom: 28,
          }}
        >
          <div>
            <span
              style={{
                fontSize: '0.78rem',
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'var(--accent-terracotta)',
              }}
            >
              Features
            </span>
            <h2 className="editorial-heading" style={{ fontSize: 'clamp(1.85rem, 3.1vw, 2.55rem)', marginTop: 6 }}>
              Built for <strong>real group trips</strong>
            </h2>
          </div>
          <p style={{ margin: 0, maxWidth: 420, color: 'var(--ink-secondary)', fontSize: '0.93rem', lineHeight: 1.55 }}>
            Clear numbers, simple splits, and easy UPI payments—without confusing terms.
          </p>
        </div>

        <div className="landing-bento-grid">
          {/* Card 1: Fewer Payments */}
          <article
            className="landing-bento-wide landing-card-surface"
            style={{
              borderColor: 'rgba(232, 122, 70, 0.28)',
              display: 'grid',
              gap: 16,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <span
                style={{
                  padding: '4px 11px',
                  borderRadius: 9999,
                  background: 'var(--accent-terracotta-soft)',
                  color: 'var(--accent-terracotta)',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                }}
              >
                Smart Settlements
              </span>
              <span
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 11,
                  background: 'var(--accent-terracotta-soft)',
                  color: 'var(--accent-terracotta)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Users size={19} />
              </span>
            </div>

            <div style={{ display: 'grid', gap: 8 }}>
              <h3 className="editorial-heading" style={{ fontSize: '1.3rem', fontWeight: 700 }}>
                Fewer UPI payments at the end
              </h3>
              <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.6, color: 'var(--ink-secondary)' }}>
                Instead of paying 5 different friends back one by one, Trip Split simplifies everyone&apos;s balances into the smallest number of payments.
              </p>
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: '11px 14px',
                borderRadius: 12,
                background: 'var(--bg-canvas)',
                border: '1px solid var(--border-subtle)',
                fontSize: '0.82rem',
              }}
            >
              <span style={{ color: 'var(--ink-muted)' }}>Paying one-by-one: 6 transfers</span>
              <span style={{ color: 'var(--accent-success)', fontWeight: 700 }}>With Trip Split: 2 transfers →</span>
            </div>
          </article>

          {/* Card 2: Exact Splits */}
          <article
            className="landing-bento-side landing-card-surface"
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 16,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <h3 className="editorial-heading" style={{ fontSize: '1.22rem', fontWeight: 700 }}>
                Split equally or custom
              </h3>
              <span
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 11,
                  background: 'var(--accent-success-soft)',
                  color: 'var(--accent-success)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <ShieldCheck size={19} />
              </span>
            </div>
            <p style={{ margin: 0, fontSize: '0.89rem', lineHeight: 1.58, color: 'var(--ink-secondary)' }}>
              Choose who joined each bill, divide equally down to the paisa, or type exact custom amounts for each friend.
            </p>
            <div
              className="tabular-nums"
              style={{
                padding: '9px 13px',
                borderRadius: 10,
                background: 'var(--accent-success-soft)',
                fontSize: '0.8rem',
                fontWeight: 600,
                color: 'var(--accent-success)',
              }}
            >
              ₹401 ÷ 2 = ₹200.50 + ₹200.50 · Exact match
            </div>
          </article>

          {/* Card 3: Group Budgets */}
          <article
            className="landing-bento-side landing-card-surface"
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 16,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 11,
                  background: 'rgba(125, 211, 252, 0.14)',
                  color: '#7DD3FC',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Wallet size={19} />
              </span>
              <h3 className="editorial-heading" style={{ fontSize: '1.22rem', fontWeight: 700 }}>
                Keep track of your budget
              </h3>
            </div>
            <p style={{ margin: 0, fontSize: '0.89rem', lineHeight: 1.58, color: 'var(--ink-secondary)' }}>
              Set a group spending budget if you want, see how much is left at a glance, and get a heads-up when spending gets close.
            </p>
            <div style={{ display: 'grid', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                <span>Budget used</span>
                <span className="tabular-nums" style={{ color: '#7DD3FC', fontWeight: 700 }}>68% used</span>
              </div>
              <div style={{ height: 6, borderRadius: 9999, background: 'rgba(148, 163, 184, 0.16)', overflow: 'hidden' }}>
                <div style={{ width: '68%', height: '100%', borderRadius: 9999, background: '#38BDF8' }} />
              </div>
            </div>
          </article>

          {/* Card 4: Live Updates & Receipts */}
          <article
            className="landing-bento-wide landing-card-surface"
            style={{
              display: 'grid',
              gap: 16,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 11,
                  background: 'rgba(147, 197, 253, 0.14)',
                  color: '#93C5FD',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Globe size={19} />
              </span>
              <h3 className="editorial-heading" style={{ fontSize: '1.26rem', fontWeight: 700 }}>
                Scan receipts &amp; update everyone live
              </h3>
            </div>
            <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.6, color: 'var(--ink-secondary)' }}>
              Upload a photo of a bill to fill in the amount faster, add expenses in foreign currencies, and let everyone in the group see changes as they happen.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {PLATFORM_CAPABILITY_CHIPS.map((chip) => (
                <span
                  key={chip}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 9999,
                    background: 'var(--bg-canvas)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    color: 'var(--ink-secondary)',
                  }}
                >
                  {chip}
                </span>
              ))}
            </div>
          </article>
        </div>
      </section>

      {/* Clean Footer */}
      <footer
        style={{
          background: '#080F1B',
          borderTop: '1px solid var(--border-subtle)',
          color: '#FFFFFF',
          padding: '48px 20px 32px',
        }}
      >
        <div
          style={{
            maxWidth: 1180,
            margin: '0 auto',
            display: 'grid',
            gap: 32,
          }}
        >
          <div className="landing-footer-grid">
            <div className="landing-footer-brand" style={{ display: 'grid', gap: 10, maxWidth: 360 }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                <span
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    background: 'var(--accent-terracotta-soft)',
                    border: '1px solid rgba(232, 122, 70, 0.35)',
                    color: 'var(--accent-terracotta)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Compass size={18} />
                </span>
                <span style={{ fontFamily: 'var(--font-serif)', fontWeight: 700, fontSize: '1.2rem' }}>
                  Trip Split
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                Split expenses. Keep things simple. Track shared trip bills, check balances anytime, and settle dues via UPI.
              </p>
            </div>

            {/* Resources Column */}
            <div style={{ display: 'grid', gap: 11 }}>
              <div
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: 'rgba(147, 197, 253, 0.75)',
                }}
              >
                Resources
              </div>
              <Link to="/support" className="landing-footer-link">
                Help Center
                <ArrowUpRight size={13} />
              </Link>
              <Link to="/support#faq" className="landing-footer-link">
                FAQs
              </Link>
              <Link to="/support#contact" className="landing-footer-link">
                Contact Support
              </Link>
            </div>

            {/* Legal Column */}
            <div style={{ display: 'grid', gap: 11 }}>
              <div
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: 'rgba(147, 197, 253, 0.75)',
                }}
              >
                Legal
              </div>
              <Link to="/privacy" className="landing-footer-link">
                Privacy Policy
              </Link>
              <Link to="/terms" className="landing-footer-link">
                Terms of Service
              </Link>
            </div>
          </div>

          <div
            style={{
              paddingTop: 22,
              borderTop: '1px solid rgba(147, 197, 253, 0.14)',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              fontSize: '0.78rem',
              color: 'rgba(216, 227, 244, 0.65)',
            }}
          >
            <span>
              © {new Date().getFullYear()} Trip Split. Track cleanly · Split fairly · Settle in fewer transfers.
            </span>
            <span>UPI transfers are completed externally and confirmed safely via manual audit logs.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
