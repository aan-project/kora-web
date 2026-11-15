// The `home` route: the role's Home (M6) with the activity-log card (M11). Actions that open drawers or other pages are hosted by the providers above the routes.
import { HomeLogCard } from '../log/HomeLogCard';
import { HomeScreen } from './HomeScreen';

export function HomePage() { return <HomeScreen logCard={<HomeLogCard />} />; }
