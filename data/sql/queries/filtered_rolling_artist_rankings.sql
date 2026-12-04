WITH track_counts AS (
    SELECT s.track_uri, COUNT(*) AS stream_count
    FROM track_stream s
    INNER JOIN matching_track_uris m ON m.track_uri = s.track_uri
    WHERE s.played_at >= :start_date AND s.played_at < :end_date
    GROUP BY s.track_uri
),
top_artists AS (
    SELECT ta.artist_uri, SUM(tc.stream_count)::bigint AS stream_count
    FROM track_counts tc
    INNER JOIN track_artist ta ON ta.track_uri = tc.track_uri
    WHERE (:filter_artists = FALSE OR ta.artist_uri IN :artist_uris)
    GROUP BY ta.artist_uri
    ORDER BY stream_count DESC, ta.artist_uri
    LIMIT 10
)
SELECT
    a.uri,
    a.name,
    a.image_url,
    NULL AS subtitle,
    ranked.stream_count
FROM top_artists ranked
INNER JOIN artist a ON a.uri = ranked.artist_uri
ORDER BY ranked.stream_count DESC, a.uri;
