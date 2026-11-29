import { routeScreen } from '../navigation/routes';
import { CreateTeamScreen } from '../screens/TeamsScreen';
export default routeScreen(CreateTeamScreen, { protected: true, auth: false });
