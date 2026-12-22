import { Amplify } from 'aws-amplify'

Amplify.configure({
  Auth: {
    Cognito: {
      userPoolId: 'ap-south-1_3ZZXqqjOD',
      userPoolClientId: '6inukfs4p3oh4h6cppd8274tbo'
    }
  }
})