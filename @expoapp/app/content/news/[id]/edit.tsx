import ResourcePage from '../../../../components/ResourcePage';

/** Edits a news entry from the active site. */
export default function EditNewsPage() {
  return <ResourcePage config={{ title: 'News article', endpoint: '/articles', mode: 'form', fields: [
    { name: 'title', label: 'Title' }, { name: 'author', label: 'Author' }, { name: 'content', label: 'Article', multiline: true },
    { name: 'imageUrl', label: 'Cover image URL' },
  ] }} />;
}
