import ResourcePage from '../../../components/ResourcePage';

/** Lists categories available to news entries. */
export default function NewsCategoriesPage() {
  return <ResourcePage config={{ title: 'News categories', endpoint: '/news/categories', mode: 'categories', collectionKeys: ['data', 'categories'] }} />;
}
