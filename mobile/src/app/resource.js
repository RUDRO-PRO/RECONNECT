import { routeScreen } from '../navigation/routes';
import ResourceScreen from '../screens/ResourceScreen';
export default routeScreen(ResourceScreen, { protected: false, auth: false });
