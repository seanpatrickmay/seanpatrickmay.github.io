import Header from '@/components/Header';

/** The project pages use the site header, with links back to the home page. */
export default function ProjectPageHeader() {
  return <Header onHome={false} />;
}
