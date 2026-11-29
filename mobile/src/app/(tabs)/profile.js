import { routeScreen } from '../../navigation/routes';
import ProfileScreen from '../../screens/ProfileScreen';
export default routeScreen(ProfileScreen, { protected: true, auth: false });
