import { routeScreen } from '../navigation/routes';
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen';
export default routeScreen(ForgotPasswordScreen, { protected: false, auth: false });
