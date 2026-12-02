import AutoScrollList from "@/components/AutoScrollList";

export default function TopTracks({ tracks = [], ...props }) {
  const items = tracks.slice(0, 10).map((t, index) => ({
    id: `${t.name}-${t.artist}-${index}`,
    title: `${t.name} – ${t.artist}`,
    image: t.image,
    placeholder: '♪',
  }));

  return (
    <AutoScrollList
      items={items}
      ariaLabel="Top tracks"
      emptyMessage="No top tracks yet"
      {...props}
    />
  );
}

