"use client";

import React from "react";
import type { R2StatsBlock } from "@/lib/analytics/r2/stats-types";
import { BestResult, CleanSweeps, Closest, DayLeader, StillToPlay } from "./today";
import { BestDay, GameFocus, GapToTop, LeadChanges, MostPlayed, MvpBand, OnARun, Race } from "./week";
import { AvgFinish, Form, GameBest, ImprovedBand, MostConsistent, PersonalBests, Rivalry, ShowsUp, Strongest, WeeksWon } from "./month";
import { Attendance, LongestReign, Personas, RecordsWall, TrophyCabinet } from "./all";

/** One statistics block by id. Each block carries its own title, sentence, colour and data from the server. */
export function StatsBlock({ block, index }: { block: R2StatsBlock; index: number }) {
  switch (block.id) {
    case "day-leader":
      return <DayLeader block={block} index={index} />;
    case "still-to-play":
      return <StillToPlay block={block} index={index} />;
    case "photo-finish":
    case "closest-game":
      return <Closest block={block} index={index} />;
    case "best-result":
      return <BestResult block={block} index={index} />;
    case "clean-sweeps":
      return <CleanSweeps block={block} index={index} />;
    case "race":
      return <Race block={block} index={index} />;
    case "gap-to-top":
      return <GapToTop block={block} index={index} />;
    case "lead-changes":
      return <LeadChanges block={block} index={index} />;
    case "best-day":
      return <BestDay block={block} index={index} />;
    case "mvp-game":
      return <MvpBand block={block} index={index} />;
    case "on-a-run":
      return <OnARun block={block} index={index} />;
    case "most-played":
      return <MostPlayed block={block} index={index} />;
    case "game-focus":
      return <GameFocus block={block} index={index} />;
    case "weeks-won":
      return <WeeksWon block={block} index={index} />;
    case "form":
      return <Form block={block} index={index} />;
    case "avg-finish":
      return <AvgFinish block={block} index={index} />;
    case "most-improved":
      return <ImprovedBand block={block} index={index} />;
    case "game-of-month":
    case "signature-games":
      return <GameBest block={block} index={index} />;
    case "shows-up":
      return <ShowsUp block={block} index={index} />;
    case "rivalry":
    case "rivalries-table":
      return <Rivalry block={block} index={index} />;
    case "most-consistent":
      return <MostConsistent block={block} index={index} />;
    case "personal-bests":
      return <PersonalBests block={block} index={index} />;
    case "strongest":
      return <Strongest block={block} index={index} />;
    case "trophy-cabinet":
      return <TrophyCabinet block={block} index={index} />;
    case "longest-reign":
      return <LongestReign block={block} index={index} />;
    case "records-wall":
      return <RecordsWall block={block} index={index} />;
    case "personas":
      return <Personas block={block} index={index} />;
    case "attendance":
      return <Attendance block={block} index={index} />;
    default:
      return null;
  }
}
