import { routeScreen } from '../navigation/routes';
import LoginScreen from '../screens/LoginScreen';
export default routeScreen(LoginScreen, { protected: false, auth: true });
