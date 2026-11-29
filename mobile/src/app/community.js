import { routeScreen } from '../navigation/routes';
import { CommunityRoomScreen } from '../screens/CommunitiesScreen';
export default routeScreen(CommunityRoomScreen, { protected: true, auth: false });
