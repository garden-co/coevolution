"use client";
import dynamic from "next/dynamic";
import { JazzProvider } from "jazz-tools/react";

const Game = dynamic(() => import("./Game").then((m) => m.Game), { ssr: false });

export function Client() {
  return (
    <JazzProvider config={{ serverUrl: "/jazz", initial: "device" }} signedOut={<p className="center">Connecting…</p>}>
      <Game />
    </JazzProvider>
  );
}
