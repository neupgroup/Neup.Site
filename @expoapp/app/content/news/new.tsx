import ResourcePage from '../../../components/ResourcePage';

/** Provides a form for creating news entries. */
export default function NewNewsPage() {
  return <ResourcePage config={{ title: 'News article', endpoint: '/articles', mode: 'form', fields: [
    { name: 'title', label: 'Title' }, { name: 'author', label: 'Author' }, { name: 'content', label: 'Article', multiline: true },
    { name: 'imageUrl', label: 'Cover image URL' },
  ] }} />;
}
