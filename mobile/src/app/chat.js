import { routeScreen } from '../navigation/routes';
import DirectChatScreen from '../screens/DirectChatScreen';
export default routeScreen(DirectChatScreen, { protected: true, auth: false });
