WITH top_tracks AS (
    SELECT s.track_uri, COUNT(*) AS stream_count
    FROM track_stream s
    INNER JOIN matching_track_uris m ON m.track_uri = s.track_uri
    WHERE s.played_at >= :start_date AND s.played_at < :end_date
    GROUP BY s.track_uri
    ORDER BY stream_count DESC, s.track_uri
    LIMIT 10
)
SELECT
    t.uri,
    t.name,
    al.image_url,
    (
        SELECT STRING_AGG(a.name, ', ' ORDER BY a.name)
        FROM track_artist ta
        INNER JOIN artist a ON a.uri = ta.artist_uri
        WHERE ta.track_uri = t.uri
    ) AS subtitle,
    ranked.stream_count
FROM top_tracks ranked
INNER JOIN track t ON t.uri = ranked.track_uri
LEFT JOIN album al ON al.uri = t.album_uri
ORDER BY ranked.stream_count DESC, t.uri;
