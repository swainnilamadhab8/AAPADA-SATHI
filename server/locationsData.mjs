/**
 * Prototype Odisha Administrative Location Hierarchy (District -> Block -> Gram Panchayat -> Village).
 * Clearly labeled as prototype data; replace with an official Odisha LGD API endpoint in production.
 */
export const PROTOTYPE_ODISHA_LOCATIONS = {
  isPrototypeData: true,
  sourceLabel: 'Prototype Odisha LGD Sample Directory',
  districts: [
    {
      id: 'puri',
      name: 'Puri',
      nameOr: 'ପୁରୀ',
      blocks: [
        {
          id: 'gop',
          name: 'Gop',
          nameOr: 'ଗୋପ',
          gramPanchayats: [
            {
              id: 'konark-nac',
              name: 'Konark NAC / Junei',
              nameOr: 'କୋଣାର୍କ / ଜୁଣେଇ',
              villages: [
                { id: 'konark', name: 'Konark', nameOr: 'କୋଣାର୍କ' },
                { id: 'chandrabhaga', name: 'Chandrabhaga', nameOr: 'ଚନ୍ଦ୍ରଭାଗା' },
                { id: 'juneisahi', name: 'Junei Sahi', nameOr: 'ଜୁଣେଇ ସାହି' },
              ],
            },
            {
              id: 'gop-gp',
              name: 'Gop',
              nameOr: 'ଗୋପ',
              villages: [
                { id: 'gop-bazar', name: 'Gop Bazar', nameOr: 'ଗୋପ ବଜାର' },
                { id: 'bedapur', name: 'Bedapur', nameOr: 'ବେଦାପୁର' },
              ],
            },
          ],
        },
        {
          id: 'nimapada',
          name: 'Nimapada',
          nameOr: 'ନିମାପଡ଼ା',
          gramPanchayats: [
            {
              id: 'chhenua',
              name: 'Chhenua',
              nameOr: 'ଛେନୁଆ',
              villages: [
                { id: 'chhenua-v', name: 'Chhenua', nameOr: 'ଛେନୁଆ' },
                { id: 'balanga', name: 'Balanga', nameOr: 'ବଳଙ୍ଗା' },
              ],
            },
            {
              id: 'arisha',
              name: 'Arisha',
              nameOr: 'ଅରିଶା',
              villages: [
                { id: 'arisha-v', name: 'Arisha', nameOr: 'ଅରିଶା' },
                { id: 'dhanua', name: 'Dhanua', nameOr: 'ଧନୁଆ' },
              ],
            },
          ],
        },
        {
          id: 'pipili',
          name: 'Pipili',
          nameOr: 'ପିପିଲି',
          gramPanchayats: [
            {
              id: 'dandamukundapur',
              name: 'Dandamukundapur',
              nameOr: 'ଦଣ୍ଡମୁକୁନ୍ଦପୁର',
              villages: [
                { id: 'dandamukundapur-v', name: 'Dandamukundapur', nameOr: 'ଦଣ୍ଡମୁକୁନ୍ଦପୁର' },
                { id: 'sakhigopal-road', name: 'Teisipur', nameOr: 'ତେଈଶିପୁର' },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'khordha',
      name: 'Khordha',
      nameOr: 'ଖୋର୍ଦ୍ଧା',
      blocks: [
        {
          id: 'bhubaneswar',
          name: 'Bhubaneswar',
          nameOr: 'ଭୁବନେଶ୍ୱର',
          gramPanchayats: [
            {
              id: 'dhauli',
              name: 'Dhauli',
              nameOr: 'ଧଉଳି',
              villages: [
                { id: 'dhauli-v', name: 'Dhauli', nameOr: 'ଧଉଳି' },
                { id: 'itipur', name: 'Itipur', nameOr: 'ଇତିପୁର' },
              ],
            },
            {
              id: 'sisupalgarh',
              name: 'Sisupalgarh',
              nameOr: 'ଶିଶୁପାଳଗଡ଼',
              villages: [
                { id: 'sisupal-v', name: 'Sisupalgarh', nameOr: 'ଶିଶୁପାଳଗଡ଼' },
                { id: 'lingipur', name: 'Lingipur', nameOr: 'ଲିଙ୍ଗିପୁର' },
              ],
            },
          ],
        },
        {
          id: 'jatni',
          name: 'Jatni',
          nameOr: 'ଜଟଣୀ',
          gramPanchayats: [
            {
              id: 'chhatabar',
              name: 'Chhatabar',
              nameOr: 'ଛତାବର',
              villages: [
                { id: 'chhatabar-v', name: 'Chhatabar', nameOr: 'ଛତାବର' },
                { id: 'arugul', name: 'Arugul', nameOr: 'ଅରୁଗୁଳ' },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'cuttack',
      name: 'Cuttack',
      nameOr: 'କଟକ',
      blocks: [
        {
          id: 'cuttack-sadar',
          name: 'Cuttack Sadar',
          nameOr: 'କଟକ ସଦର',
          gramPanchayats: [
            {
              id: 'kandarpur',
              name: 'Kandarpur',
              nameOr: 'କନ୍ଦରପୁର',
              villages: [
                { id: 'kandarpur-v', name: 'Kandarpur', nameOr: 'କନ୍ଦରପୁର' },
                { id: 'gopalpur-c', name: 'Gopalpur', nameOr: 'ଗୋପାଳପୁର' },
              ],
            },
          ],
        },
        {
          id: 'athagarh',
          name: 'Athagarh',
          nameOr: 'ଆଠଗଡ଼',
          gramPanchayats: [
            {
              id: 'radhakishorepur',
              name: 'Radhakishorepur',
              nameOr: 'ରାଧାକିଶୋରପୁର',
              villages: [
                { id: 'radhakishorepur-v', name: 'Radhakishorepur', nameOr: 'ରାଧାକିଶୋରପୁର' },
                { id: 'gurudijhatia', name: 'Gurudijhatia', nameOr: 'ଗୁରୁଡ଼ିଝାଟିଆ' },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'kendrapara',
      name: 'Kendrapara',
      nameOr: 'କେନ୍ଦ୍ରାପଡ଼ା',
      blocks: [
        {
          id: 'rajnagar',
          name: 'Rajnagar',
          nameOr: 'ରାଜନଗର',
          gramPanchayats: [
            {
              id: 'satabhaya',
              name: 'Satabhaya / Bagapatia',
              nameOr: 'ସାତଭାୟା / ବଗପାଟିଆ',
              villages: [
                { id: 'bagapatia', name: 'Bagapatia', nameOr: 'ବଗପାଟିଆ' },
                { id: 'gupti', name: 'Gupti', nameOr: 'ଗୁପ୍ତି' },
              ],
            },
            {
              id: 'rajnagar-gp',
              name: 'Rajnagar',
              nameOr: 'ରାଜନଗର',
              villages: [
                { id: 'rajnagar-v', name: 'Rajnagar', nameOr: 'ରାଜନଗର' },
                { id: 'talchua', name: 'Talchua', nameOr: 'ତାଳଚୁଆ' },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'balasore',
      name: 'Balasore',
      nameOr: 'ବାଲେଶ୍ୱର',
      blocks: [
        {
          id: 'balasore-sadar',
          name: 'Balasore Sadar',
          nameOr: 'ବାଲେଶ୍ୱର ସଦର',
          gramPanchayats: [
            {
              id: 'chandipur',
              name: 'Chandipur',
              nameOr: 'ଚାନ୍ଦିପୁର',
              villages: [
                { id: 'chandipur-v', name: 'Chandipur', nameOr: 'ଚାନ୍ଦିପୁର' },
                { id: 'balaramgadi', name: 'Balaramgadi', nameOr: 'ବଳରାମଗଡ଼ି' },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'jagatsinghpur',
      name: 'Jagatsinghpur',
      nameOr: 'ଜଗତସିଂହପୁର',
      blocks: [
        {
          id: 'erasama',
          name: 'Erasama',
          nameOr: 'ଏରସମା',
          gramPanchayats: [
            {
              id: 'gadakujanga',
              name: 'Gadakujanga',
              nameOr: 'ଗଡ଼କୁଜଙ୍ଗ',
              villages: [
                { id: 'gadakujanga-v', name: 'Gadakujanga', nameOr: 'ଗଡ଼କୁଜଙ୍ଗ' },
                { id: 'dhinkia', name: 'Dhinkia', nameOr: 'ଢିଙ୍କିଆ' },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'bhadrak',
      name: 'Bhadrak',
      nameOr: 'ଭଦ୍ରକ',
      blocks: [
        {
          id: 'basudevpur',
          name: 'Basudevpur',
          nameOr: 'ବାସୁଦେବପୁର',
          gramPanchayats: [
            {
              id: 'eram',
              name: 'Eram',
              nameOr: 'ଇରମ',
              villages: [
                { id: 'eram-v', name: 'Eram', nameOr: 'ଇରମ' },
                { id: 'chudamani', name: 'Chudamani', nameOr: 'ଚୂଡ଼ାମଣି' },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'ganjam',
      name: 'Ganjam',
      nameOr: 'ଗଞ୍ଜାମ',
      blocks: [
        {
          id: 'chhatrapur',
          name: 'Chhatrapur',
          nameOr: 'ଛତ୍ରପୁର',
          gramPanchayats: [
            {
              id: 'aryapalli',
              name: 'Aryapalli',
              nameOr: 'ଆର୍ଯ୍ୟପଲ୍ଲୀ',
              villages: [
                { id: 'aryapalli-v', name: 'Aryapalli', nameOr: 'ଆର୍ଯ୍ୟପଲ୍ଲୀ' },
                { id: 'gopalpur-g', name: 'Gopalpur-on-Sea', nameOr: 'ଗୋପାଳପୁର' },
              ],
            },
          ],
        },
      ],
    },
  ],
};
