import {
  Alert,
  Button,
  Group,
  Loader,
  NumberInput,
  Select,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { IconPlayerPause, IconPlayerPlay, IconPlayerSkipBack, IconPlayerSkipForward } from "@tabler/icons-react";
import { useEffect, useLayoutEffect, useState } from "react";

import { RollingRankingEntity, RollingRankingItem, toFiltersQuery } from "../api";
import { useRollingRankings } from "../useApi";
import { useFilters } from "../useFilters";
import styles from "./AnimatedRankings.module.css";
import { IntervalUnit, isCalendarDate, lastStepIndex, offsetDate } from "./rollingRankingDates";

const units: IntervalUnit[] = ["days", "weeks", "months", "years"];
const EMPTY_ITEMS: RollingRankingItem[] = [];

interface AnimatedRow {
  item: RollingRankingItem;
  position: number;
  entering: boolean;
  leaving: boolean;
}

function RankedList({ items }: { items: RollingRankingItem[] }) {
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
  entity: RollingRankingEntity;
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
  const { data, isFetching, isError, error, refetch } = useRollingRankings(
    entity, startDate, endDate,
  );
  // Keep the last frame visible until the next window is ready.
  const [displayed, setDisplayed] = useState(data);
  useEffect(() => {
    if (data) setDisplayed(data);
  }, [data]);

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

  const visible = data ?? displayed;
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
        <Text size="sm" fw={600}>{visible?.start_date ?? startDate} to {visible?.end_date ?? endDate}</Text>
        {isFetching && <Loader size="xs" aria-label="Loading rankings" />}
      </Group>
      {isError && (
        <Alert color="red" title="Unable to load rankings">
          {error.message}
          <Button size="compact-xs" variant="subtle" onClick={() => refetch()}>Retry</Button>
        </Alert>
      )}
      {visible && visible.items.length === 0 && (
        <Text size="sm" c="dimmed">No streams in this window. Step forward to explore another window.</Text>
      )}
      <div aria-busy={isFetching}>
        <RankedList items={visible?.items ?? EMPTY_ITEMS} />
      </div>
    </Stack>
  );
}

export function AnimatedRankings({ entity }: { entity: RollingRankingEntity }) {
  const year = new Date().getFullYear();
  const [minDate, setMinDate] = useState(`${year - 2}-01-01`);
  const [maxDate, setMaxDate] = useState(`${year}-01-01`);
  const [windowSize, setWindowSize] = useState<string | number>(1);
  const [windowUnit, setWindowUnit] = useState<IntervalUnit>("years");
  const [step, setStep] = useState<string | number>(1);
  const [stepUnit, setStepUnit] = useState<IntervalUnit>("months");
  const filters = { ...useFilters() };
  delete filters.wrapped;

  let validation = "";
  if (!isCalendarDate(minDate) || !isCalendarDate(maxDate)) {
    validation = "Enter valid minimum and maximum dates.";
  } else if (minDate > maxDate) {
    validation = "Maximum date must be on or after minimum date.";
  } else if (!Number.isSafeInteger(windowSize) || Number(windowSize) < 1 ||
             !Number.isSafeInteger(step) || Number(step) < 1) {
    validation = "Lookback window and step must be positive whole numbers.";
  } else if (!offsetDate(minDate, -Number(windowSize), windowUnit)) {
    validation = "The lookback window starts before the supported date range.";
  }
  const maxIndex = validation ? 0 : lastStepIndex(minDate, maxDate, Number(step), stepUnit);
  const playbackKey = JSON.stringify([
    entity, minDate, maxDate, windowSize, windowUnit, step, stepUnit, toFiltersQuery(filters),
  ]);
  return (
    <div className={styles.panel}>
      <h3>Top 10 {entity} over time</h3>
      <div className={styles.controls}>
        <TextInput label="Min date" type="date" value={minDate}
          onChange={(event) => setMinDate(event.currentTarget.value)} />
        <TextInput label="Max date" type="date" value={maxDate}
          onChange={(event) => setMaxDate(event.currentTarget.value)} />
        <div className={styles.interval}>
          <NumberInput label="Lookback" aria-label="Lookback window" min={1}
            allowDecimal={false} allowNegative={false} value={windowSize} onChange={setWindowSize} />
          <Select label="Unit" aria-label="Lookback unit" data={units} value={windowUnit}
            allowDeselect={false} onChange={(value) => {
              const unit = units.find((unit) => unit === value);
              if (unit) setWindowUnit(unit);
            }} />
        </div>
        <div className={styles.interval}>
          <NumberInput label="Step" min={1} allowDecimal={false} allowNegative={false}
            value={step} onChange={setStep} />
          <Select label="Unit" aria-label="Step unit" data={units} value={stepUnit}
            allowDeselect={false} onChange={(value) => {
              const unit = units.find((unit) => unit === value);
              if (unit) setStepUnit(unit);
            }} />
        </div>
      </div>
      <Text size="xs" c="dimmed" mb="md">
        Min/max are window end dates. Windows include the start date and exclude the end date.
        These dates replace the global listening-date filter; other filters still apply.
        Play advances every 2 seconds after loading and loops to the beginning.
      </Text>
      {validation ? <Alert color="red">{validation}</Alert> : (
        <RankingPlayback key={playbackKey} entity={entity} minDate={minDate} maxIndex={maxIndex}
          windowSize={Number(windowSize)} windowUnit={windowUnit} step={Number(step)} stepUnit={stepUnit} />
      )}
    </div>
  );
}
