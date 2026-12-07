"use client";

import { useEffect } from "react";
import { MARKUP } from "@/lib/markup";
import { initApp } from "@/lib/app";

export default function Shell() {
  useEffect(() => initApp(), []);
  return <div dangerouslySetInnerHTML={{ __html: MARKUP }} />;
}
