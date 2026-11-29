import { routeScreen } from '../navigation/routes';
import NotificationsScreen from '../screens/NotificationsScreen';
export default routeScreen(NotificationsScreen, { protected: true, auth: false });
