import { routeScreen } from '../../navigation/routes';
import TeamsScreen from '../../screens/TeamsScreen';
export default routeScreen(TeamsScreen, { protected: false, auth: false });
