import type { Mod } from "../types";
import { body } from "./body";
import { carbon } from "./carbon";
import { silicon } from "./silicon";
import { decay } from "./decay";
import { hunting } from "./hunting";
import { pioneers } from "./pioneers";

// Every module in the game, in the order they act each tick.
// To add one: write a file in this folder and add it to this list (see CONTRIBUTING.md).
export const mods: Mod[] = [body, carbon, silicon, decay, hunting, pioneers];
