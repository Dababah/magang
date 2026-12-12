"use client";

import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import { motion, useReducedMotion, type Transition } from "motion/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

type DashboardCardProps = {
  as: "article" | "div" | "section";
  className: string;
  children: ReactNode;
};

export function DashboardCard({ as, className, children }: DashboardCardProps) {
  const reduceMotion = useReducedMotion();
  const transition: Transition = {
    duration: 0.55,
    ease: [0.22, 1, 0.36, 1],
  };
  const motionProps = {
    initial: reduceMotion ? false : { opacity: 0, y: 20 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.15 },
    transition,
    whileHover: reduceMotion ? undefined : { y: -4, scale: 1.01 },
  };

  if (as === "article") {
    return (
      <motion.article className={className} {...motionProps}>
        {children}
      </motion.article>
    );
  }

  if (as === "section") {
    return (
      <motion.section className={className} {...motionProps}>
        {children}
      </motion.section>
    );
  }

  return (
    <motion.div className={className} {...motionProps}>
      {children}
    </motion.div>
  );
}

export function ScrollRevealTitle({ text }: { text: string }) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const title = titleRef.current;
    if (!title || reduceMotion) return;

    const context = gsap.context(() => {
      gsap.fromTo(
        title.querySelectorAll(".word-reveal-word"),
        { autoAlpha: 0, y: 24 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.65,
          stagger: 0.12,
          ease: "power3.out",
          scrollTrigger: {
            trigger: title,
            start: "top 88%",
            once: true,
          },
        },
      );
    }, title);

    return () => context.revert();
  }, [reduceMotion, text]);

  return (
    <h1 ref={titleRef} aria-label={text}>
      {text.split(/\s+/).map((word, index) => (
        <span
          className="word-reveal-word"
          aria-hidden="true"
          key={`${word}-${index}`}>
          {word}
        </span>
      ))}
    </h1>
  );
}
