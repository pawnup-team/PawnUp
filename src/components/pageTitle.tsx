// React 19 hoists <title> and <meta> into <head>.
export const PageTitle = ({ title }: { title: string }) => (
  <>
    <title>{title}</title>
    <meta property="og:title" content={title} />
  </>
);
