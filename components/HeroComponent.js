"use client";

import React from "react";
import { HeroParallax } from "@/components/ui/HeroParallax";

export default function HeroComponent() {
  return <HeroParallax products={products.map(product => ({ ...product, link: "/names?search=" + encodeURIComponent(product.title) }))} />;
}

export const products = [
  {
    title: "437",
    normalized: true,
    resolvable: true,
    thumbnail:
      "linagee/437.og.svg",
  },
  {
    title: "wizard",
    normalized: true,
    resolvable: true,
    thumbnail:
      "/linagee/wizard.og.svg",
  },
  {
    title: "0972",
    normalized: true,
    resolvable: true,
    thumbnail:
      "/linagee/0972.og.svg",
  },

  {
    title: "b",
    normalized: true,
    resolvable: true,
    thumbnail:
      "/linagee/b.og.svg",
  },
  {
    title: "account",
    normalized: true,
    resolvable: true,
    thumbnail:
      "/linagee/account.og.svg",
  },
  {
    title: "feel",
    normalized: true,
    resolvable: true,
    thumbnail:
      "/linagee/feel.og.svg",
  },

  {
    title: "jess",
    normalized: true,
    resolvable: true,
    thumbnail:
      "linagee/jess.og.svg",
  },
  {
    title: "robot",
    normalized: true,
    resolvable: true,
    thumbnail:
      "/linagee/robot.og.svg",
  },
  {
    title: "vacation",
    normalized: true,
    resolvable: true,
    thumbnail:
      "/linagee/vacation.og.svg",
  },
  {
    title: "844",
    normalized: true,
    resolvable: true,
    thumbnail:
      "/linagee/844.og.svg",
  },
  {
    title: "ai",
    normalized: true,
    resolvable: true,
    thumbnail:
      "/linagee/ai.og.svg",
  },

  {
    title: "advertising",
    normalized: true,
    resolvable: true,
    thumbnail:
      "/linagee/advertising.og.svg",
  },
  {
    title: "pfp",
    normalized: true,
    resolvable: true,
    thumbnail:
      "/linagee/pfp.og.svg",
  },
  {
    title: "the",
    normalized: true,
    resolvable: true,
    thumbnail:
      "/linagee/the.og.svg",
  },
  {
    title: "bobby",
    normalized: true,
    resolvable: true,
    thumbnail:
      "/linagee/bobby.og.svg",
  },
];
