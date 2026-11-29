import { routeScreen } from '../navigation/routes';
import EditProfileScreen from '../screens/EditProfileScreen';
export default routeScreen(EditProfileScreen, { protected: true, auth: false });
