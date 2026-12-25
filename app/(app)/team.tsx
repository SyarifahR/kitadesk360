import { Redirect } from 'expo-router';

export default function TeamTasksLink() {
  return <Redirect href={{ pathname: '/items', params: { scope: 'team' } }} />;
}
