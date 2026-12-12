import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Compass,
  Globe,
  PieChart,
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
    label: 'Zero-Sum Balance Check',
    detail: 'Member net balances always sum strictly to ₹0',
    bg: 'var(--bg-mint)',
  },
  {
    value: 8,
    formatter: (n) => String(n),
    label: 'Supported Currencies',
    detail: 'INR, USD, EUR, GBP, THB, AED, SGD & JPY converted cleanly',
    bg: 'var(--bg-apricot)',
  },
  {
    value: 0,
    formatter: (n) => `${n} paise`,
    label: 'Floating-Point Drift',
    detail: 'All splits & totals computed strictly in integer paise',
    bg: 'var(--bg-sage)',
  },
  {
    value: 15,
    formatter: (n) => `≤ ${n}`,
    label: 'Exact DP Group Size',
    detail: 'Bitmask DP guarantees fewest payments mathematically',
    bg: 'var(--bg-slate)',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Create a Trip & Budget',
    desc: 'Give your trip a title, add an optional destination label, set an overall group budget, and invite friends with a secure link.',
    bg: 'var(--bg-mint)',
    Visual: EditorialSuitcaseSvg,
  },
  {
    step: '02',
    title: 'Log & Split Expenses',
    desc: 'Record stays, meals, or transport in seconds, scan receipts with OCR, and split equally or with exact custom amounts.',
    bg: 'var(--bg-blush)',
    Visual: EditorialPassportSvg,
  },
  {
    step: '03',
    title: 'Settle via Minimum UPI',
    desc: 'See who owes whom, copy verified recipient UPI IDs with exact amounts, and record completed transfers in an audit log.',
    bg: 'var(--bg-slate)',
    Visual: HotAirBalloonSvg,
  },
];

const PLATFORM_FEATURES = [
  {
    bg: 'var(--bg-sage)',
    Icon: ShieldCheck,
    title: 'Exact Integer-Paise Accounting',
    desc: 'Equal splits distribute leftover paise deterministically and custom splits validate exact sums—never a floating-point rounding discrepancy.',
  },
  {
    bg: 'var(--bg-apricot)',
    Icon: Users,
    title: 'True Minimum-Payment Solver',
    desc: 'Independent sub-groups and tangled debts are compressed into the mathematically fewest settlements via Bitmask Dynamic Programming.',
  },
  {
    bg: 'var(--bg-mint)',
    Icon: Wallet,
    title: 'Flexible Group Budgets',
    desc: 'Set a shared group budget, watch remaining balance and category bars update live, and see clear non-blocking warnings if spending spikes.',
  },
  {
    bg: 'var(--bg-slate)',
    Icon: Globe,
    title: 'Real-Time Sync & OCR Receipts',
    desc: 'Pre-fill bills from uploaded receipts, handle 8 currencies cleanly, and sync expenses live across your group with Socket.IO conflict guards.',
  },
];

export function LandingPage() {
  const heroRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '16%']);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-canvas)', color: 'var(--ink-primary)' }}>
      {/* Sticky Glassmorphism Navbar */}
      <header
        className="glass-panel"
        style={{
          position: 'fixed',
          top: 14,
          left: 16,
          right: 16,
          zIndex: 50,
          maxWidth: 1180,
          margin: '0 auto',
          padding: '10px 18px',
          borderRadius: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
        }}
      >
        <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              background: 'var(--btn-ink)',
              color: '#FFFFFF',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Compass size={20} />
          </span>
          <span style={{ fontFamily: 'var(--font-serif)', fontWeight: 700, fontSize: '1.25rem' }}>
            Trip Split
          </span>
        </Link>

        <nav
          aria-label="Landing navigation"
          style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}
        >
          <a
            href="#how-it-works"
            style={{
              padding: '8px 12px',
              fontSize: '0.88rem',
              fontWeight: 600,
              color: 'var(--ink-secondary)',
            }}
          >
            How It Works
          </a>
          <a
            href="#features"
            style={{
              padding: '8px 12px',
              fontSize: '0.88rem',
              fontWeight: 600,
              color: 'var(--ink-secondary)',
            }}
          >
            Features
          </a>
          <Link
            to="/login"
            style={{
              padding: '9px 18px',
              borderRadius: 'var(--radius-pill)',
              fontWeight: 600,
              fontSize: '0.88rem',
              background: 'var(--surface-white)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            Log in
          </Link>
          <Link
            to="/signup"
            style={{
              padding: '9px 20px',
              borderRadius: 'var(--radius-pill)',
              fontWeight: 700,
              fontSize: '0.88rem',
              background: 'var(--btn-ink)',
              color: '#FFFFFF',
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
          padding: '116px 20px 72px',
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
            gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
            gap: 36,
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
                gap: 8,
                width: 'fit-content',
                padding: '8px 15px',
                borderRadius: 9999,
                fontSize: '0.82rem',
                fontWeight: 700,
              }}
            >
              <Sparkles size={14} color="#F6C8A0" />
              Group Expense &amp; Minimum UPI Settlement Platform
            </span>

            <h1
              className="editorial-heading"
              style={{
                fontSize: 'clamp(2.6rem, 5vw, 4.2rem)',
                color: '#FFFFFF',
                lineHeight: 1.08,
              }}
            >
              Travel Together.{' '}
              <strong
                style={{
                  background: 'linear-gradient(135deg, #FFFFFF 0%, #93C5FD 55%, #F6AD7B 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                Split Smarter.
              </strong>
            </h1>

            <p
              style={{
                margin: 0,
                fontSize: '1.08rem',
                lineHeight: 1.65,
                color: 'rgba(255, 255, 255, 0.88)',
                maxWidth: 530,
              }}
            >
              Every shared trip has expenses. Trip Split makes tracking, splitting and settling them effortless.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 4 }}>
              <Link
                to="/dashboard"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 9,
                  background: 'linear-gradient(135deg, #F08A55 0%, #DF6A38 100%)',
                  color: '#FFFFFF',
                  padding: '15px 28px',
                  borderRadius: 'var(--radius-pill)',
                  fontWeight: 700,
                  fontSize: '0.96rem',
                  boxShadow: '0 16px 36px rgba(240, 138, 85, 0.36)',
                }}
              >
                Create Your Trip
                <ArrowRight size={18} />
              </Link>

              <a
                href="#features"
                className="glass-dark"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '15px 26px',
                  borderRadius: 'var(--radius-pill)',
                  fontWeight: 700,
                  fontSize: '0.96rem',
                }}
              >
                Explore Features
              </a>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, paddingTop: 6 }}>
              {[
                'Plan your own route',
                'Integer-paise accuracy',
                'Minimum UPI settlements',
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
                  <CheckCircle2 size={16} color="#8CE0BF" />
                  {item}
                </span>
              ))}
            </div>
          </motion.div>

          {/* Right Decorative Travel Showcase + Live Settlement Preview */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.12 }}
            style={{ position: 'relative', display: 'grid', gap: 16 }}
          >
            {/* Floating Flight Ledger Badge */}
            <motion.div
              animate={shouldReduceMotion ? {} : { y: [0, -7, 0] }}
              transition={{ duration: 4.4, repeat: Infinity, ease: 'easeInOut' }}
              className="glass-panel"
              style={{
                justifySelf: 'end',
                borderRadius: 9999,
                padding: '8px 16px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                fontSize: '0.82rem',
                fontWeight: 700,
                color: 'var(--ink-primary)',
              }}
            >
              <Plane size={15} color="var(--accent-terracotta)" />
              4 Friends · Settled in Just 2 Transfers
            </motion.div>

            {/* Decorative Group Travel Card */}
            <div
              className="framed-illustration photo-zoom-container"
              style={{
                borderRadius: 'var(--radius-xl)',
                boxShadow: '0 24px 60px rgba(0, 0, 0, 0.35)',
              }}
            >
              <SmartImage
                src={HERO_MEDIA.groupTravel}
                alt="Decorative photograph of friends traveling together"
                fallbackVariant="coastal"
                priority
                height={292}
              />
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'linear-gradient(180deg, transparent 48%, rgba(11, 21, 38, 0.86) 100%)',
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
                  <div style={{ fontSize: '0.76rem', opacity: 0.88 }}>Shared Group Ledger</div>
                  <div style={{ fontFamily: 'var(--font-serif)', fontWeight: 700, fontSize: '1.15rem' }}>
                    Your trip, your pace—zero spreadsheet clutter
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

            {/* Glassmorphic Settlement Route Preview Card */}
            <motion.div
              animate={shouldReduceMotion ? {} : { y: [0, 6, 0] }}
              transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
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
                <span>Optimal Bitmask DP Settlement Plan</span>
                <span style={{ color: 'var(--accent-success)' }}>Verified Zero-Sum</span>
              </div>
              <RouteConnector fromLabel="Meera" toLabel="Aarav · ₹3,150" />
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Animated Platform Statistics Section */}
      <section
        id="metrics"
        style={{
          maxWidth: 1180,
          margin: '0 auto',
          padding: '72px 20px 28px',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 18,
          }}
        >
          {PLATFORM_METRICS.map((item, idx) => (
            <motion.div
              key={item.label}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.35, delay: idx * 0.05 }}
              style={{
                background: item.bg,
                borderRadius: 'var(--radius-xl)',
                padding: 14,
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              <div
                style={{
                  background: 'var(--surface-white)',
                  borderRadius: 'var(--radius-lg)',
                  padding: '20px 18px',
                  height: '100%',
                  display: 'grid',
                  gap: 6,
                }}
              >
                <div
                  className="tabular-nums"
                  style={{
                    fontFamily: 'var(--font-serif)',
                    fontWeight: 700,
                    fontSize: '2.1rem',
                    color: 'var(--ink-primary)',
                  }}
                >
                  <AnimatedCounter value={item.value} formatter={item.formatter} />
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--accent-terracotta)' }}>
                  {item.label}
                </div>
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                  {item.detail}
                </p>
              </div>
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
        }}
      >
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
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
                fontSize: '0.8rem',
                fontWeight: 700,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: 'var(--accent-terracotta)',
              }}
            >
              How It Works
            </span>
            <h2 className="editorial-heading" style={{ fontSize: 'clamp(1.85rem, 3.1vw, 2.55rem)', marginTop: 6 }}>
              Simple expense clarity in <strong>three steps</strong>
            </h2>
          </div>
          <p style={{ margin: 0, maxWidth: 430, color: 'var(--ink-secondary)', fontSize: '0.94rem', lineHeight: 1.55 }}>
            You choose where, when, and how your group travels—Trip Split keeps the budget, bills, and settlements effortless.
          </p>
        </motion.div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))',
            gap: 20,
          }}
        >
          {HOW_IT_WORKS_STEPS.map(({ step, title, desc, bg, Visual }, idx) => (
            <motion.div
              key={step}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.38, delay: idx * 0.08 }}
              whileHover={shouldReduceMotion ? undefined : { y: -4 }}
              style={{
                background: bg,
                borderRadius: 'var(--radius-xl)',
                padding: 16,
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div
                style={{
                  background: 'var(--surface-white)',
                  borderRadius: 'var(--radius-lg)',
                  padding: 22,
                  height: '100%',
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
                      fontSize: '0.95rem',
                      padding: '5px 12px',
                      borderRadius: 9999,
                      background: 'var(--bg-canvas)',
                      color: 'var(--accent-terracotta)',
                    }}
                  >
                    Step {step}
                  </span>
                  <Visual size={48} />
                </div>
                <h3 className="editorial-heading" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                  {title}
                </h3>
                <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-secondary)', lineHeight: 1.58 }}>
                  {desc}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Core Platform Feature Showcase */}
      <section
        id="features"
        style={{
          maxWidth: 1180,
          margin: '0 auto',
          padding: '36px 20px 80px',
        }}
      >
        <div style={{ marginBottom: 26 }}>
          <span
            style={{
              fontSize: '0.8rem',
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: 'var(--accent-terracotta)',
            }}
          >
            Platform Capabilities
          </span>
          <h2 className="editorial-heading" style={{ fontSize: 'clamp(1.85rem, 3.1vw, 2.55rem)', marginTop: 6 }}>
            Engineered for <strong>real travel groups</strong>
          </h2>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
            gap: 18,
          }}
        >
          {PLATFORM_FEATURES.map(({ bg, Icon, title, desc }, idx) => (
            <motion.div
              key={title}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.35, delay: idx * 0.06 }}
              whileHover={shouldReduceMotion ? undefined : { y: -4 }}
              style={{
                background: bg,
                borderRadius: 'var(--radius-xl)',
                padding: 16,
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              <div
                style={{
                  background: 'var(--surface-white)',
                  borderRadius: 'var(--radius-lg)',
                  padding: 20,
                  height: '100%',
                  display: 'grid',
                  gap: 10,
                }}
              >
                <span
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 13,
                    background: 'var(--bg-canvas)',
                    color: 'var(--accent-terracotta)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon size={20} />
                </span>
                <h3 className="editorial-heading" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                  {title}
                </h3>
                <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.55, color: 'var(--ink-secondary)' }}>
                  {desc}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Editorial Footer */}
      <footer
        style={{
          background: '#0C1524',
          borderTop: '1px solid var(--border-subtle)',
          color: '#FFFFFF',
          padding: '48px 20px 36px',
        }}
      >
        <div
          style={{
            maxWidth: 1180,
            margin: '0 auto',
            display: 'grid',
            gap: 28,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 20,
            }}
          >
            <div style={{ display: 'grid', gap: 8, maxWidth: 440 }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                <span
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 11,
                    background: 'var(--accent-terracotta)',
                    color: '#FFFFFF',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Compass size={19} />
                </span>
                <span style={{ fontFamily: 'var(--font-serif)', fontWeight: 700, fontSize: '1.3rem' }}>
                  Trip Split
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'rgba(255,255,255,0.78)', lineHeight: 1.55 }}>
                Shared travel expense management, group budgets, and mathematically minimal UPI settlement plans.
              </p>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, fontSize: '0.88rem', fontWeight: 600 }}>
              <a href="#how-it-works" style={{ color: 'rgba(255,255,255,0.86)' }}>
                How It Works
              </a>
              <a href="#features" style={{ color: 'rgba(255,255,255,0.86)' }}>
                Features
              </a>
              <Link to="/login" style={{ color: 'rgba(255,255,255,0.86)' }}>
                Log in
              </Link>
              <Link to="/signup" style={{ color: 'rgba(255,255,255,0.86)' }}>
                Sign up
              </Link>
              <Link to="/dashboard" style={{ color: '#F6C8A0' }}>
                Open Workspace →
              </Link>
            </div>
          </div>

          <div
            style={{
              paddingTop: 20,
              borderTop: '1px solid rgba(255,255,255,0.14)',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              gap: 12,
              fontSize: '0.78rem',
              color: 'rgba(255,255,255,0.68)',
            }}
          >
            <span>All balances stored in integer paise with verified zero-sum invariants.</span>
            <span>UPI transfers are completed externally and confirmed safely via manual audit logs.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
