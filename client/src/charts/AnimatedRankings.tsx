import { Alert, Button, Group, Loader, Stack, Text } from "@mantine/core";
import { IconPlayerPause, IconPlayerPlay, IconPlayerSkipBack, IconPlayerSkipForward } from "@tabler/icons-react";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";

import { ActiveFilters, toFiltersQuery } from "../api";
import { useArtists, useTracks } from "../useApi";
import { useFilters } from "../useFilters";
import { minYear } from "../utils";
import styles from "./AnimatedRankings.module.css";
import { IntervalUnit, isCalendarDate, lastStepIndex, offsetDate } from "./rollingRankingDates";

type RankingEntity = "tracks" | "artists";

interface RankingItem {
  uri: string;
  name: string;
  image_url: string | null;
  subtitle: string | null;
  stream_count: number;
}

const EMPTY_ITEMS: RankingItem[] = [];
const top10 = { sort: "Most streams", limit: 10 };

function useTrackRanking(filters: ActiveFilters) {
  const result = useTracks({ ...top10, filters });
  const items = useMemo(() => result.data?.pages[0]?.items.map((track): RankingItem => ({
    uri: track.track_uri,
    name: track.track_name,
    image_url: track.album_image_url,
    subtitle: track.artist_names?.join(", ") || null,
    stream_count: track.track_stream_count,
  })), [result.data]);
  return { ...result, items };
}

function useArtistRanking(filters: ActiveFilters) {
  const result = useArtists({ ...top10, filters });
  const items = useMemo(() => result.data?.pages[0]?.items.map((artist): RankingItem => ({
    uri: artist.artist_uri,
    name: artist.artist_name,
    image_url: artist.artist_image_url,
    subtitle: null,
    stream_count: artist.artist_stream_count,
  })), [result.data]);
  return { ...result, items };
}

interface AnimatedRow {
  item: RankingItem;
  position: number;
  entering: boolean;
  leaving: boolean;
}

function RankedList({ items }: { items: RankingItem[] }) {
  const [rows, setRows] = useState<AnimatedRow[]>([]);

  useLayoutEffect(() => {
    // Keep existing DOM nodes in place: reparenting can cancel CSS transitions.
    setRows((previous) => [
      ...previous.map((row) => {
        const position = items.findIndex((item) => item.uri === row.item.uri);
        return position < 0
          ? { ...row, position: 10, entering: false, leaving: true }
          : { item: items[position], position, entering: false, leaving: false };
      }),
      ...items.flatMap((item, position) =>
        previous.some((row) => row.item.uri === item.uri)
          ? []
          : [{ item, position, entering: true, leaving: false }],
      ),
    ]);
    let secondFrame = 0;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        setRows((previous) => previous.map((row) => ({ ...row, entering: false })));
      });
    });
    const cleanup = window.setTimeout(() => {
      setRows((previous) => previous.filter((row) => !row.leaving));
    }, 650);
    return () => {
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
      window.clearTimeout(cleanup);
    };
  }, [items]);

  return (
    <ol className={styles.list} aria-label="Top 10 ranking">
      {rows.map(({ item, position, entering, leaving }) => (
        <li
          key={item.uri}
          className={styles.row}
          aria-hidden={leaving}
          aria-posinset={position + 1}
          aria-setsize={items.length}
          style={{
            transform: `translateY(${(entering || leaving ? 10 : position) * 64}px)`,
            opacity: entering || leaving ? 0 : 1,
            zIndex: leaving ? 0 : 1,
          }}
        >
          <span className={styles.rank}>{position + 1}</span>
          {item.image_url ? (
            <img className={styles.artwork} src={item.image_url} alt="" />
          ) : <span className={styles.artwork} />}
          <div className={styles.name}>
            <Text size="sm" fw={600} truncate title={item.name}>{item.name}</Text>
            {item.subtitle && <Text size="xs" c="dimmed" truncate>{item.subtitle}</Text>}
          </div>
          <div className={styles.count}>
            <Text size="sm" fw={600}>{item.stream_count.toLocaleString()}</Text>
            <Text size="xs" c="dimmed">{item.stream_count === 1 ? "stream" : "streams"}</Text>
          </div>
        </li>
      ))}
    </ol>
  );
}

interface PlaybackProps {
  entity: RankingEntity;
  minDate: string;
  maxIndex: number;
  windowSize: number;
  windowUnit: IntervalUnit;
  step: number;
  stepUnit: IntervalUnit;
}

function RankingPlayback({
  entity, minDate, maxIndex, windowSize, windowUnit, step, stepUnit,
}: PlaybackProps) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const endDate = offsetDate(minDate, index * step, stepUnit);
  const startDate = offsetDate(endDate, -windowSize, windowUnit);
  const filters = useFilters();
  // Entity is fixed for this component's lifetime (it is part of the key).
  const useRanking = entity === "tracks" ? useTrackRanking : useArtistRanking;
  const { items: data, isFetching, isError, error, refetch } = useRanking({
    ...filters, wrapped: `${startDate}..${endDate}`,
  });
  // Keep the last frame visible until the next window is ready.
  const [displayed, setDisplayed] = useState<{ startDate: string; endDate: string; items: RankingItem[] }>();
  useEffect(() => {
    if (data) setDisplayed({ startDate, endDate, items: data });
  }, [data, startDate, endDate]);

  useEffect(() => {
    if (!playing || isFetching || isError || !data) return;
    const timer = window.setTimeout(() => {
      setIndex((previous) => previous === maxIndex ? 0 : previous + 1);
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [playing, isFetching, isError, data, maxIndex]);

  useEffect(() => {
    if (isError) setPlaying(false);
  }, [isError]);

  // Also stop playback when the app is backgrounded.
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) setPlaying(false);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  const visible = data ? { startDate, endDate, items: data } : displayed;
  const busy = isFetching || !data;
  return (
    <Stack gap="sm">
      <Group justify="space-between" gap="xs">
        <Group gap="xs">
          <Button
            variant="default" size="compact-sm" aria-label="Step back"
            disabled={playing || busy || index === 0}
            onClick={() => setIndex((previous) => previous - 1)}
          ><IconPlayerSkipBack size={18} /></Button>
          <Button
            size="compact-sm"
            leftSection={playing ? <IconPlayerPause size={16} /> : <IconPlayerPlay size={16} />}
            disabled={!playing && (busy || isError || maxIndex === 0)}
            onClick={() => setPlaying((previous) => !previous)}
          >{playing ? "Pause" : "Play"}</Button>
          <Button
            variant="default" size="compact-sm" aria-label="Step forward"
            disabled={playing || busy || index === maxIndex}
            onClick={() => setIndex((previous) => previous + 1)}
          ><IconPlayerSkipForward size={18} /></Button>
        </Group>
        <Text size="xs" c="dimmed">Window {index + 1} of {maxIndex + 1}</Text>
      </Group>
      <Group gap="xs" aria-live="polite">
        <Text size="sm" fw={600}>{visible?.startDate ?? startDate} to {visible?.endDate ?? endDate}</Text>
        {isFetching && <Loader size="xs" aria-label="Loading rankings" />}
      </Group>
      {isError && (
        <Alert color="red" title="Unable to load rankings">
          {error?.message}
          <Button size="compact-xs" variant="subtle" onClick={() => refetch()}>Retry</Button>
        </Alert>
      )}
      {visible && visible.items.length === 0 && (
        <Text size="sm" c="dimmed">No streams in this window.</Text>
      )}
      <div aria-busy={isFetching}>
        <RankedList items={visible?.items ?? EMPTY_ITEMS} />
      </div>
    </Stack>
  );
}

interface RankingSchedule {
  minDate: string;
  maxIndex: number;
  windowSize: number;
  windowUnit: IntervalUnit;
  step: number;
  stepUnit: IntervalUnit;
}

function schedule(
  windowSize: number, windowUnit: IntervalUnit, step: number, stepUnit: IntervalUnit,
  rangeStart: string, rangeEnd: string,
): RankingSchedule {
  const minDate = offsetDate(rangeStart, windowSize, windowUnit);
  const maxDate = minDate > rangeEnd ? minDate : rangeEnd;
  return {
    minDate, windowSize, windowUnit, step, stepUnit,
    maxIndex: lastStepIndex(minDate, maxDate, step, stepUnit),
  };
}

function today() {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
    .toISOString().slice(0, 10);
}

// Windows fit inside the Wrapped range, sized to its length; otherwise cover all time.
function defaultSchedule(wrapped: string | undefined): RankingSchedule {
  const tomorrow = offsetDate(today(), 1, "days");
  const [start, end] = wrapped?.split("..") ?? [];
  if (start && end && isCalendarDate(start) && isCalendarDate(end) && start < end) {
    const rangeEnd = end < tomorrow ? end : tomorrow;
    if (offsetDate(start, 1, "years") <= end) {
      return schedule(3, "months", 2, "weeks", start, rangeEnd);
    }
    if (offsetDate(start, 2, "months") <= end) {
      return schedule(1, "months", 1, "weeks", start, rangeEnd);
    }
    return schedule(1, "weeks", 1, "days", start, rangeEnd);
  }
  return schedule(1, "years", 1, "months", `${minYear}-01-01`, tomorrow);
}

export function AnimatedRankings({ entity }: { entity: RankingEntity }) {
  const filters = useFilters();
  const plan = defaultSchedule(filters.wrapped);
  const playbackKey = JSON.stringify([entity, plan, toFiltersQuery(filters)]);
  return (
    <div className={styles.panel}>
      <RankingPlayback key={playbackKey} entity={entity} {...plan} />
    </div>
  );
}
