import { Artist } from "../api";
import { RowDesign } from "../design/RowDesign";
import { useAlbums } from "../useApi";
import { useSetFilters } from "../useFilters";
import { useIsMobile } from "../useIsMobile";

export function ArtistRow({ artist, compact = false }: { artist: Artist; compact?: boolean }) {
  const isMobile = useIsMobile();
  const setFilters = useSetFilters();
  const { items: artistAlbums } = useAlbums({ filters: { artists: [artist.artist_uri] } });

  const onClick = () =>
    setFilters({
      artists: [artist.artist_uri],
    });

  const highestRankedAlbum = artistAlbums
    ? artistAlbums.sort(
        (a, b) => b.album_stream_count - a.album_stream_count
      )[0]
    : undefined;

  return (
    <RowDesign
      compact={compact}
      onClick={onClick}
      primaryText={artist.artist_name}
      itemURI={artist.artist_uri}
      src={artist.artist_image_url}
      secondarySrc={highestRankedAlbum?.album_image_url}
      stats={[
        { label: "Streams", value: artist.artist_stream_count ?? 0 },
        isMobile || compact
          ? null
          : { label: "Popularity", value: artist.artist_popularity },
        isMobile || compact
          ? null
          : {
              label: "Liked Tracks",
              value: `${artist.artist_liked_track_count} / ${artist.artist_track_count}`,
            },
      ]}
    />
  );
}
