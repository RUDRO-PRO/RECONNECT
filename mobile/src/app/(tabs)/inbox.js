import { routeScreen } from '../../navigation/routes';
import ConversationsScreen from '../../screens/ConversationsScreen';
export default routeScreen(ConversationsScreen, { protected: true, auth: false });
