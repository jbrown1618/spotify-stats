import { Tabs } from "@mantine/core";
import { useEffect, useState } from "react";

import { AnimatedRankings } from "../charts/AnimatedRankings";
import { ArtistsBarChart } from "../charts/ArtistsBarChart";
import { ArtistStreamsLineChart } from "../charts/ArtistsLineChart";
import { ArtistsStreamingHistoryStack } from "../charts/ArtistsStreamingHistoryStack";
import { StreamShareAreaChart } from "../charts/StreamShareAreaChart";
import { DisplayGrid } from "../design/DisplayGrid";
import { ArtistRow } from "../list-items/ArtistRow";
import { ArtistTile } from "../list-items/ArtistTile";
import {
  PAGE_SIZE,
  useArtists,
  useArtistsStreamingHistory,
  useArtistsStreamsByMonth,
  useArtistsStreamShareByMonth,
} from "../useApi";
import { SectionHeading } from "./SectionHeading";

const artistSortOptions = ["Most streams", "Least streams", "Alphabetical"];

// Narrower mobile padding keeps every tab on one row.
const tabPadding = { base: "xs", sm: "md" };

export function ArtistsSection() {
  const { shouldRender: shouldRenderMonths } = useArtistsStreamsByMonth();
  const { shouldRender: shouldRenderStreams } = useArtistsStreamingHistory();
  const [sort, setSort] = useState("Most streams");
  const { items, total, isLoading, fetchNextPage, isFetchingNextPage } =
    useArtists({ sort, limit: PAGE_SIZE });
  const {
    data: shareRows,
    shouldRender: shouldRenderShare,
  } = useArtistsStreamShareByMonth();

  const [activeTab, setActiveTab] = useState<string | null>(null);
  useEffect(() => {
    setActiveTab(
      shouldRenderMonths
        ? "months"
        : shouldRenderShare ? "share" : shouldRenderStreams ? "streams" : "count"
    );
  }, [shouldRenderMonths, shouldRenderShare, shouldRenderStreams]);

  return (
    <div>
      <SectionHeading title="Artists" total={total} />

      <Tabs
        value={activeTab}
        onChange={setActiveTab}
      >
        <Tabs.List>
          <Tabs.Tab
            px={tabPadding}
            value="months"
            style={{ display: shouldRenderMonths ? undefined : "none" }}
          >
            Months
          </Tabs.Tab>
          <Tabs.Tab
            px={tabPadding}
            value="share"
            style={{ display: shouldRenderShare ? undefined : "none" }}
          >
            Share
          </Tabs.Tab>
          <Tabs.Tab
            px={tabPadding}
            value="streams"
            style={{ display: shouldRenderStreams ? undefined : "none" }}
          >
            Streams
          </Tabs.Tab>
          <Tabs.Tab value="count" px={tabPadding}>
            Count
          </Tabs.Tab>
          <Tabs.Tab value="rankings" px={tabPadding}>Animated</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel
          value="months"
          style={{ display: shouldRenderMonths ? undefined : "none" }}
        >
          <ArtistsStreamingHistoryStack />
        </Tabs.Panel>

        <Tabs.Panel
          value="share"
          style={{ display: shouldRenderShare ? undefined : "none" }}
        >
          <StreamShareAreaChart
            rows={shareRows ?? []}
            title="Artist stream share over time"
            description="Monthly stream share for your current top 10 artists, with all other streams grouped as Other."
          />
        </Tabs.Panel>

        <Tabs.Panel
          value="streams"
          style={{ display: shouldRenderStreams ? undefined : "none" }}
        >
          <ArtistStreamsLineChart />
        </Tabs.Panel>

        <Tabs.Panel value="count">
          <ArtistsBarChart />
        </Tabs.Panel>
        <Tabs.Panel value="rankings">
          {activeTab === "rankings" && <AnimatedRankings entity="artists" />}
        </Tabs.Panel>
      </Tabs>

      <DisplayGrid
        loading={isLoading}
        items={items}
        total={total}
        sortOptions={artistSortOptions}
        sort={sort}
        onSortChange={setSort}
        getKey={(artist) => artist.artist_uri}
        renderTile={(artist) => <ArtistTile artist={artist} />}
        renderLargeTile={(artist) => <ArtistTile large artist={artist} />}
        renderRow={(artist) => <ArtistRow artist={artist} />}
        isFetchingNextPage={isFetchingNextPage}
        onLoadMore={() => fetchNextPage()}
      />
    </div>
  );
}
