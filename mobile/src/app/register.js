import { routeScreen } from '../navigation/routes';
import RegisterOtpScreen from '../screens/RegisterOtpScreen';
export default routeScreen(RegisterOtpScreen, { protected: false, auth: true });
