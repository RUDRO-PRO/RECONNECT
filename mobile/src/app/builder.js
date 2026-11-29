import { routeScreen } from '../navigation/routes';
import ProfileScreen from '../screens/ProfileScreen';
export default routeScreen(ProfileScreen, { protected: false, auth: false });
