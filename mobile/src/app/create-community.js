import { routeScreen } from '../navigation/routes';
import { CreateCommunityScreen } from '../screens/CommunitiesScreen';
export default routeScreen(CreateCommunityScreen, { protected: true, auth: false });
