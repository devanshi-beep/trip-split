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

const PLATFORM_CAPABILITY_CHIPS = [
  '8 Currencies',
  'Socket.IO Live Sync',
  'Tesseract OCR Scan',
  'Conflict Version Locks',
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
                fontSize: 'clamp(2.15rem, 5vw, 4.2rem)',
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
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 270px), 1fr))',
            gap: 20,
          }}
        >
          {HOW_IT_WORKS_STEPS.map(({ step, title, desc, bg, Visual }, idx) => (
            <motion.div
              key={step}
              initial={shouldReduceMotion ? false : { y: 12 }}
              whileInView={{ y: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.38, delay: idx * 0.08 }}
              whileHover={shouldReduceMotion ? undefined : { y: -4 }}
              style={{
                background: bg,
                border: '1px solid var(--border-subtle)',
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
                      fontSize: '0.92rem',
                      padding: '5px 12px',
                      borderRadius: 9999,
                      background: 'var(--bg-canvas)',
                      border: '1px solid var(--border-subtle)',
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

      {/* Asymmetric Bento Feature Showcase */}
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
              Platform Capabilities
            </span>
            <h2 className="editorial-heading" style={{ fontSize: 'clamp(1.85rem, 3.1vw, 2.55rem)', marginTop: 6 }}>
              Engineered for <strong>real travel groups</strong>
            </h2>
          </div>
          <p style={{ margin: 0, maxWidth: 420, color: 'var(--ink-secondary)', fontSize: '0.93rem', lineHeight: 1.55 }}>
            Built like a modern financial ledger so every rupee, share, and UPI transfer adds up with zero surprises.
          </p>
        </div>

        <div className="landing-bento-grid">
          {/* Card 1 (Wide Anchor): True Minimum-Payment Solver */}
          <motion.article
            initial={shouldReduceMotion ? false : { y: 12 }}
            whileInView={{ y: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.35 }}
            className="landing-bento-wide landing-card-surface"
            style={{
              background:
                'linear-gradient(145deg, rgba(24, 41, 69, 0.96) 0%, rgba(14, 24, 41, 0.98) 100%)',
              borderColor: 'rgba(240, 138, 85, 0.28)',
              display: 'grid',
              gap: 18,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <span
                style={{
                  padding: '5px 12px',
                  borderRadius: 9999,
                  background: 'rgba(240, 138, 85, 0.14)',
                  border: '1px solid rgba(240, 138, 85, 0.32)',
                  color: 'var(--accent-terracotta)',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                }}
              >
                Bitmask Dynamic Programming
              </span>
              <span
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 13,
                  background: 'rgba(240, 138, 85, 0.16)',
                  color: 'var(--accent-terracotta)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Users size={20} />
              </span>
            </div>

            <div style={{ display: 'grid', gap: 8 }}>
              <h3 className="editorial-heading" style={{ fontSize: '1.35rem', fontWeight: 700 }}>
                True Minimum-Payment Solver
              </h3>
              <p style={{ margin: 0, fontSize: '0.91rem', lineHeight: 1.6, color: 'var(--ink-secondary)' }}>
                Independent sub-groups and tangled multi-member debts are compressed into the mathematically fewest UPI settlements—guaranteed optimal for groups up to 15 active balances.
              </p>
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: '12px 16px',
                borderRadius: 14,
                background: 'rgba(9, 17, 32, 0.65)',
                border: '1px solid rgba(147, 197, 253, 0.14)',
                fontSize: '0.82rem',
              }}
            >
              <span style={{ color: 'var(--ink-muted)' }}>Pairwise ledger: 6 payments</span>
              <span style={{ color: '#8CE0BF', fontWeight: 700 }}>Trip Split solver: 2 transfers →</span>
            </div>
          </motion.article>

          {/* Card 2 (Side): Exact Integer-Paise Accounting */}
          <motion.article
            initial={shouldReduceMotion ? false : { y: 12 }}
            whileInView={{ y: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.35, delay: 0.06 }}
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
                Exact Integer-Paise Accounting
              </h3>
              <span
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  background: 'var(--bg-sage)',
                  color: '#8CE0BF',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <ShieldCheck size={20} />
              </span>
            </div>
            <p style={{ margin: 0, fontSize: '0.89rem', lineHeight: 1.58, color: 'var(--ink-secondary)' }}>
              Equal splits distribute leftover paise deterministically and custom splits enforce exact sums—never a floating-point discrepancy.
            </p>
            <div
              className="tabular-nums"
              style={{
                padding: '9px 13px',
                borderRadius: 11,
                background: 'rgba(140, 224, 191, 0.08)',
                border: '1px solid rgba(140, 224, 191, 0.22)',
                fontSize: '0.8rem',
                fontWeight: 600,
                color: '#8CE0BF',
              }}
            >
              ₹401 ÷ 2 = ₹200.50 + ₹200.50 · Zero drift
            </div>
          </motion.article>

          {/* Card 3 (Side): Flexible Group Budgets */}
          <motion.article
            initial={shouldReduceMotion ? false : { y: 12 }}
            whileInView={{ y: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.35, delay: 0.1 }}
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
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  background: 'var(--bg-mint)',
                  color: '#7DD3FC',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Wallet size={20} />
              </span>
              <h3 className="editorial-heading" style={{ fontSize: '1.22rem', fontWeight: 700 }}>
                Flexible Group Budgets
              </h3>
            </div>
            <p style={{ margin: 0, fontSize: '0.89rem', lineHeight: 1.58, color: 'var(--ink-secondary)' }}>
              Set a shared trip budget, watch category progress update live, and get non-blocking alerts when group spending spikes.
            </p>
            <div style={{ display: 'grid', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                <span>Budget utilization</span>
                <span className="tabular-nums" style={{ color: '#7DD3FC', fontWeight: 700 }}>68% used</span>
              </div>
              <div style={{ height: 7, borderRadius: 9999, background: 'rgba(147, 197, 253, 0.14)', overflow: 'hidden' }}>
                <div style={{ width: '68%', height: '100%', borderRadius: 9999, background: 'linear-gradient(90deg, #38BDF8 0%, #8CE0BF 100%)' }} />
              </div>
            </div>
          </motion.article>

          {/* Card 4 (Wide): Real-Time Sync & OCR Receipts */}
          <motion.article
            initial={shouldReduceMotion ? false : { y: 12 }}
            whileInView={{ y: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.35, delay: 0.14 }}
            className="landing-bento-wide landing-card-surface"
            style={{
              display: 'grid',
              gap: 16,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 13,
                    background: 'var(--bg-slate)',
                    color: '#93C5FD',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Globe size={20} />
                </span>
                <h3 className="editorial-heading" style={{ fontSize: '1.28rem', fontWeight: 700 }}>
                  Real-Time Sync &amp; OCR Receipts
                </h3>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.6, color: 'var(--ink-secondary)' }}>
              Upload a receipt to pre-fill bill totals automatically, track foreign currency spends cleanly with locked INR conversion snapshots, and sync every edit across connected travelers without overwrite conflicts.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {PLATFORM_CAPABILITY_CHIPS.map((chip) => (
                <span
                  key={chip}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 9999,
                    background: 'rgba(147, 197, 253, 0.08)',
                    border: '1px solid rgba(147, 197, 253, 0.2)',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    color: 'var(--ink-primary)',
                  }}
                >
                  {chip}
                </span>
              ))}
            </div>
          </motion.article>
        </div>
      </section>

      {/* Distinctive Editorial SaaS Footer (Zero Navbar Duplication) */}
      <footer
        style={{
          background:
            'radial-gradient(circle at 85% 0%, rgba(56, 189, 248, 0.08) 0%, transparent 45%), #080F1B',
          borderTop: '1px solid rgba(147, 197, 253, 0.16)',
          color: '#FFFFFF',
          padding: '54px 20px 36px',
        }}
      >
        <div
          style={{
            maxWidth: 1180,
            margin: '0 auto',
            display: 'grid',
            gap: 36,
          }}
        >
          <div className="landing-footer-grid">
            {/* Compact Brand Identity */}
            <div className="landing-footer-brand" style={{ display: 'grid', gap: 12, maxWidth: 380 }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                <span
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    background: 'rgba(240, 138, 85, 0.16)',
                    border: '1px solid rgba(240, 138, 85, 0.42)',
                    color: 'var(--accent-terracotta)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Compass size={18} />
                </span>
                <span style={{ fontFamily: 'var(--font-serif)', fontWeight: 700, fontSize: '1.22rem' }}>
                  Trip Split
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'rgba(216, 227, 244, 0.76)', lineHeight: 1.6 }}>
                Group travel expense ledgers, honest budgets, and minimum-transfer UPI settlements engineered with zero-sum integer-paise precision.
              </p>
              <span
                style={{
                  width: 'fit-content',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  color: '#8CE0BF',
                  padding: '4px 10px',
                  borderRadius: 9999,
                  background: 'rgba(140, 224, 191, 0.08)',
                  border: '1px solid rgba(140, 224, 191, 0.22)',
                }}
              >
                Zero-Sum Paise Ledger
              </span>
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
