"use client";

import { useEffect, useRef } from "react";
import { countPosts } from "@/lib/api/visits";

/** Posts seen on this page load, each counted once, sent together. */
const counted = new Set<string>();
const waiting: string[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

function send() {
  timer = null;
  while (waiting.length) void countPosts("view", waiting.splice(0, 20));
}

/** Counts a business post once half of it has been on screen. */
export function useSeen(postId: string | null) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !postId || counted.has(postId)) return;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        watch.disconnect();
        if (counted.has(postId)) return;
        counted.add(postId);
        waiting.push(postId);
        timer ??= setTimeout(send, 1500);
      },
      { threshold: 0.5 },
    );
    watch.observe(el);
    return () => watch.disconnect();
  }, [postId]);
  return ref;
}
