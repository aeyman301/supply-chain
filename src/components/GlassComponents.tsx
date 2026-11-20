import React from "react";
import { GlassCard } from "./ui";

interface GradientBackgroundProps {
  className?: string;
  orbs?: Array<{
    x: string;
    y: string;
    size: string;
    color: string;
    animationDelay?: string;
    animationDuration?: string;
  }>;
}

const defaultOrbs = [
  { x: "10%", y: "-10%", size: "400px", color: "rgba(14, 165, 233, 0.5)", animationDelay: "0s", animationDuration: "20s" },
  { x: "80%", y: "20%", size: "300px", color: "rgba(139, 92, 246, 0.45)", animationDelay: "-5s", animationDuration: "25s" },
  { x: "50%", y: "80%", size: "350px", color: "rgba(16, 185, 129, 0.4)", animationDelay: "-10s", animationDuration: "18s" },
  { x: "-5%", y: "50%", size: "280px", color: "rgba(245, 158, 11, 0.35)", animationDelay: "-15s", animationDuration: "22s" },
  { x: "90%", y: "90%", size: "320px", color: "rgba(239, 68, 68, 0.3)", animationDelay: "-7s", animationDuration: "28s" },
];

export function GradientBackground({ className = "", orbs = defaultOrbs }: GradientBackgroundProps) {
  return (
    <div className={`glass-gradient-bg ${className}`} aria-hidden="true">
      {orbs.map((orb, i) => (
        <div
          key={i}
          className="glass-mesh-orb"
          style={{
            left: orb.x,
            top: orb.y,
            width: orb.size,
            height: orb.size,
            background: `radial-gradient(circle at center, ${orb.color} 0%, transparent 70%)`,
            animationDelay: orb.animationDelay,
            animationDuration: orb.animationDuration,
          }}
        />
      ))}
    </div>
  );
}

export function GlassNavbar({
  logo,
  links,
  cta,
  onThemeToggle,
  theme,
}: {
  logo: React.ReactNode;
  links: Array<{ label: string; href: string; icon?: React.ReactNode }>;
  cta?: { label: string; href: string };
  onThemeToggle: () => void;
  theme: "dark" | "light";
}) {
  return (
    <header className="glass-header">
      <div className="max-w-[1600px] mx-auto px-4 md:px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {logo}
          <span className="hidden sm:block font-bold text-lg glass-text-primary">Integrated Plant Suite</span>
        </div>
        <nav className="hidden md:flex items-center gap-1">
          {links.map((link, i) => (
            <a
              key={i}
              href={link.href}
              className="glass-nav-link"
            >
              {link.icon && <span className="glass-nav-icon">{link.icon}</span>}
              {link.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {cta && (
            <a href={cta.href} className="glass-btn-primary hidden sm:inline-flex">
              {cta.label}
            </a>
          )}
          <button
            onClick={onThemeToggle}
            className="glass-btn-ghost p-2"
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? "☀" : "🌙"}
          </button>
        </div>
      </div>
    </header>
  );
}

export function Hero({
  headline,
  description,
  cta,
  secondaryCta,
  className = "",
}: {
  headline: string;
  description: string;
  cta?: { label: string; href: string };
  secondaryCta?: { label: string; href: string };
  className?: string;
}) {
  return (
    <section className={`relative max-w-[1600px] mx-auto px-4 md:px-6 py-20 md:py-32 ${className}`}>
      <div className="glass-elevated glass-border-luminous glass-edge-highlight p-8 md:p-12 animate-fade-in-up glass-contain">
        <div className="max-w-3xl">
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold glass-text-primary text-shadow-md leading-tight mb-6">
            {headline}
          </h1>
          <p className="text-lg md:text-xl glass-text-secondary leading-relaxed mb-8 max-w-2xl">
            {description}
          </p>
          <div className="flex flex-wrap gap-3">
            {cta && (
              <a href={cta.href} className="glass-btn-primary">
                {cta.label}
              </a>
            )}
            {secondaryCta && (
              <a href={secondaryCta.href} className="glass-btn-secondary">
                {secondaryCta.label}
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function Features({
  title,
  subtitle,
  features,
}: {
  title: string;
  subtitle?: string;
  features: Array<{ icon: React.ReactNode; title: string; description: string }>;
}) {
  return (
    <section className="max-w-[1600px] mx-auto px-4 md:px-6 py-16 md:py-24">
      <div className="text-center max-w-3xl mx-auto mb-16">
        <h2 className="text-3xl md:text-4xl font-bold glass-text-primary mb-4">{title}</h2>
        {subtitle && <p className="text-lg glass-text-secondary">{subtitle}</p>}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
        {features.map((feature, i) => (
          <GlassCard key={i} hoverBrighten edgeHighlight className="h-full flex flex-col">
            <div className="w-12 h-12 glass-base glass-border-subtle rounded-xl flex items-center justify-center mb-4 glass-text-accent">
              {feature.icon}
            </div>
            <h3 className="font-semibold glass-text-primary mb-2">{feature.title}</h3>
            <p className="glass-text-secondary text-sm leading-relaxed flex-1">{feature.description}</p>
          </GlassCard>
        ))}
      </div>
    </section>
  );
}

export function Pricing({
  title,
  subtitle,
  plans,
}: {
  title: string;
  subtitle?: string;
  plans: Array<{
    name: string;
    price: string;
    period?: string;
    features: string[];
    cta: { label: string; href: string };
    recommended?: boolean;
  }>;
}) {
  return (
    <section className="max-w-[1600px] mx-auto px-4 md:px-6 py-16 md:py-24">
      <div className="text-center max-w-3xl mx-auto mb-16">
        <h2 className="text-3xl md:text-4xl font-bold glass-text-primary mb-4">{title}</h2>
        {subtitle && <p className="text-lg glass-text-secondary">{subtitle}</p>}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6 items-start">
        {plans.map((plan, i) => (
          <GlassCard
            key={i}
            variant={plan.recommended ? "elevated" : "primary"}
            className={`h-full flex flex-col ${plan.recommended ? "glass-border-accent relative" : ""}`}
            edgeHighlight={plan.recommended}
          >
            {plan.recommended && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 glass-btn-primary text-xs px-3 py-1 rounded-full">
                Recommended
              </div>
            )}
            <h3 className="font-semibold glass-text-primary mb-1">{plan.name}</h3>
            <div className="flex items-baseline gap-1 mb-6">
              <span className="text-4xl font-bold glass-text-primary">{plan.price}</span>
              {plan.period && <span className="glass-text-muted">{plan.period}</span>}
            </div>
            <ul className="space-y-3 mb-6 flex-1">
              {plan.features.map((feature, fi) => (
                <li key={fi} className="flex items-center gap-2 text-sm glass-text-secondary">
                  <svg className="w-5 h-5 text-emerald-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  {feature}
                </li>
              ))}
            </ul>
            <a href={plan.cta.href} className={plan.recommended ? "glass-btn-primary w-full text-center" : "glass-btn-secondary w-full text-center"}>
              {plan.cta.label}
            </a>
          </GlassCard>
        ))}
      </div>
    </section>
  );
}

export function Footer({
  logo,
  columns,
  socialLinks,
  copyright,
}: {
  logo: React.ReactNode;
  columns: Array<{ title: string; links: Array<{ label: string; href: string }> }>;
  socialLinks?: Array<{ icon: React.ReactNode; href: string }>;
  copyright?: string;
}) {
  return (
    <footer className="glass-ambient glass-border-subtle border-t mt-auto">
      <div className="max-w-[1600px] mx-auto px-4 md:px-6 py-12 md:py-16">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8 mb-12">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              {logo}
              <span className="font-bold text-lg glass-text-primary">Integrated Plant Suite</span>
            </div>
            <p className="glass-text-secondary text-sm max-w-xs">Supply chain management for modern manufacturing.</p>
            {socialLinks && (
              <div className="flex gap-3 mt-6">
                {socialLinks.map((social, i) => (
                  <a key={i} href={social.href} className="glass-btn-ghost p-2 hover:glass-border-luminous transition-all">
                    {social.icon}
                  </a>
                ))}
              </div>
            )}
          </div>
          {columns.map((col, i) => (
            <div key={i}>
              <h4 className="font-semibold glass-text-primary mb-4">{col.title}</h4>
              <ul className="space-y-2">
                {col.links.map((link, li) => (
                  <li key={li}>
                    <a href={link.href} className="text-sm glass-text-secondary hover:glass-text-primary transition-colors">
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {copyright && (
          <div className="border-t border-white/10 pt-8 text-center text-sm glass-text-muted">
            {copyright}
          </div>
        )}
      </div>
    </footer>
  );
}