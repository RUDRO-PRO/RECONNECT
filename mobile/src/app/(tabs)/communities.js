import { routeScreen } from '../../navigation/routes';
import CommunitiesScreen from '../../screens/CommunitiesScreen';
export default routeScreen(CommunitiesScreen, { protected: false, auth: false });
