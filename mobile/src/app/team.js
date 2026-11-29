import { routeScreen } from '../navigation/routes';
import TeamWorkspaceScreen from '../screens/TeamWorkspaceScreen';
export default routeScreen(TeamWorkspaceScreen, { protected: true, auth: false });
