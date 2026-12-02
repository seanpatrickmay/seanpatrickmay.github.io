import AutoScrollList from '@/components/AutoScrollList';

export default function TopArtists({ artists = [], ...props }) {
  const items = artists.slice(0, 10).map((artist, index) => ({
    id: artist.name || `artist-${index}`,
    title: artist.name,
    image: artist.image,
    placeholder: '♪',
  }));

  return (
    <AutoScrollList
      items={items}
      ariaLabel="Top artists"
      emptyMessage="No top artists yet"
      {...props}
    />
  );
}

