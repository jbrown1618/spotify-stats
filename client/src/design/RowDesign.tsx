import { Paper, Pill, Skeleton, Text } from "@mantine/core";
import clsx from "clsx";

import { useIsMobile } from "../useIsMobile";
import { KPI, KPIProps } from "./KPI";
import styles from "./RowDesign.module.css";
import { SpotifyLink } from "./SpotifyLink";

interface RowDesignProps {
  src: string;
  primaryText: string | JSX.Element;
  itemURI: string;
  secondarySrc?: string;
  secondaryText?: string | JSX.Element;
  tertiaryText?: string | JSX.Element;
  labels?: string[];
  stats?: (KPIProps | null)[];
  onClick?: () => void;
  compact?: boolean;
}

export function RowDesign({
  src,
  itemURI,
  secondarySrc,
  primaryText,
  secondaryText,
  tertiaryText,
  labels,
  stats,
  onClick,
  compact = false,
}: RowDesignProps) {
  const isMobile = useIsMobile();
  return (
    <Paper
      onClick={onClick}
      className={clsx(styles.row, compact && styles.compact, onClick && styles.rowClickable)}
    >
      <div
        className={styles.rowBackground}
        style={{ backgroundImage: `url(${secondarySrc ?? src})` }}
      />
      <div className={styles.rowContent}>
        <img src={src} className={styles.rowImage} />
        <div className={styles.rowText}>
          <div className={styles.rowTextPrimary}>
            <Text fw={700}>{primaryText}</Text>
            {labels?.map((labelText) => (
              <Pill bg="gray">{labelText}</Pill>
            ))}
          </div>
          {typeof secondaryText === "string" ? (
            <Text>{secondaryText}</Text>
          ) : (
            secondaryText
          )}
          {typeof tertiaryText === "string" ? (
            <Text c="dimmed">{tertiaryText}</Text>
          ) : (
            tertiaryText
          )}
        </div>
      </div>

      <div className={styles.rowStats}>
        {stats?.map((stat) =>
          stat ? <KPI key={stat.label} {...stat} compact={compact || stat.compact} /> : null
        )}
        {!isMobile && (
          <KPI
            value={
              <div className={styles.spotifyLinkContainer}>
                <SpotifyLink uri={itemURI} size={20} />
              </div>
            }
            label="Open"
            compact={compact}
          />
        )}
      </div>
      {isMobile && (
        <div className={styles.spotifyLinkMobile}>
          <SpotifyLink uri={itemURI} />
        </div>
      )}
    </Paper>
  );
}

export function RowSkeleton() {
  return (
    <Paper className={styles.row}>
      <div className={styles.rowContent}>
        <Skeleton w={70} h={70} />
        <div className={styles.rowText}>
          <Skeleton w={160} h={16} mb={6} />
          <Skeleton w={120} h={14} mb={4} />
          <Skeleton w={80} h={12} />
        </div>
      </div>
      <div className={styles.rowStats}>
        <Skeleton w={50} h={30} />
        <Skeleton w={50} h={30} />
      </div>
    </Paper>
  );
}
