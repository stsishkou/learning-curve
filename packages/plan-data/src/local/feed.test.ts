import { describeFocusFeed } from '@lc/plan-service/testing'

import { createProcessFeed } from './feed'

describeFocusFeed('process feed', createProcessFeed)
