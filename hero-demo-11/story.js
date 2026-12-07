/* =========================================================
   Section 2: inside the sock, one scroll at a time.
   Scroll 1  Softness   the heel under a magnifier: terry loops stand up, a heel lands on them, they spring back
   Scroll 2  Weaving    the leg under the magnifier: the rib knits itself row by row, stretches open, snaps back
   The page snaps from one to the next; each plays once when it arrives (it is not tied to the scroll position).
   ========================================================= */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ribPatch, terryPatch } from './yarn.js';

const root = document.getElementById('story'), stage = document.getElementById('storyStage');
const lens = document.getElementById('lens'), cv = document.getElementById('lensGL');
const loupe = document.getElementById('loupe'), loupeHi = document.getElementById('loupeHi');   // the round magnifier the rib step is shown in
const photo = document.getElementById('storySock'), svg = document.getElementById('storyLink');
const ring = svg.querySelector('circle'), link = svg.querySelector('path');
const chaps = [...root.querySelectorAll('.chap')], dots = [...root.querySelectorAll('.story__rail i')];
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = window.matchMedia('(pointer: coarse)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const back = x => { x = clamp(x); const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const spring = x => { x = clamp(x); return x === 0 ? 0 : x === 1 ? 1 : Math.pow(2, -9 * x) * Math.sin((x * 10 - 0.75) * (2 * Math.PI) / 3) + 1; };

// where on the sock photo each chapter looks (fractions of the image)
const SPOT = [[0.70, 0.672], [0.515, 0.43]], LOGO = [0.48, 0.232];   // heel, leg, and the Written logo on the photo
const T_MOVE = 3.9;                                    // step 2: after the stretch, the magnifier travels to the logo
// the light's route over the woven logo: the centre lines of its letters, left to right, then the underline, then round the diamond (fractions of the picture)
const ROUTE = [[[0.0453,0.6579],[0.0447,0.6551],[0.045,0.6511],[0.0462,0.6467],[0.0487,0.6422],[0.0508,0.6379],[0.052,0.6344]],[[0.031,0.5756],[0.0338,0.5765],[0.0376,0.5767],[0.0414,0.5758],[0.0445,0.5736],[0.0464,0.5696],[0.0479,0.5655],[0.0484,0.5611],[0.0489,0.5567],[0.05,0.5522],[0.0509,0.5478],[0.0518,0.5433],[0.0527,0.5389],[0.0538,0.5344],[0.055,0.53],[0.0564,0.5256],[0.0578,0.5211],[0.0598,0.5167],[0.0624,0.5122],[0.065,0.5078],[0.0671,0.5033],[0.0687,0.4989],[0.0704,0.4945],[0.0725,0.4904],[0.0747,0.4862],[0.0766,0.4821],[0.0786,0.478],[0.0801,0.4739],[0.0822,0.4697],[0.0841,0.4656],[0.0853,0.4611],[0.0868,0.4567],[0.0879,0.4522],[0.0899,0.4479],[0.093,0.4439],[0.0961,0.4401],[0.099,0.4362],[0.1013,0.4322],[0.1032,0.4278],[0.105,0.4233],[0.1067,0.4189],[0.1083,0.4144],[0.1103,0.4102],[0.1126,0.4061],[0.1151,0.4019],[0.1181,0.3981],[0.1206,0.3939],[0.1233,0.3898],[0.1262,0.3856],[0.1293,0.3815],[0.1326,0.3773],[0.1356,0.3732],[0.1379,0.3689],[0.1398,0.3644],[0.1413,0.36],[0.1433,0.3556],[0.1459,0.3516],[0.1492,0.3477],[0.1533,0.3439],[0.1573,0.3399],[0.1608,0.3356],[0.1637,0.3311],[0.1659,0.3267],[0.1681,0.3226],[0.1704,0.3187],[0.173,0.3149],[0.1764,0.311],[0.1797,0.3067],[0.1833,0.3022],[0.1868,0.2982],[0.1905,0.2953],[0.1945,0.2931],[0.1988,0.2919],[0.2022,0.291]],[[0.2216,0.4105],[0.2227,0.4109],[0.2224,0.4125],[0.2209,0.415],[0.2171,0.4184],[0.2141,0.4227],[0.2118,0.4267],[0.2091,0.4301],[0.2069,0.4337],[0.2043,0.4373],[0.2022,0.4411],[0.2004,0.4453],[0.1978,0.449],[0.1953,0.4525],[0.1929,0.4561],[0.1913,0.4601],[0.1899,0.4644],[0.1881,0.4689],[0.1855,0.4733],[0.1829,0.4778],[0.1811,0.4822],[0.179,0.486],[0.1769,0.4896],[0.1747,0.4931],[0.1724,0.4967],[0.1705,0.5011],[0.1691,0.5056],[0.167,0.51],[0.1643,0.5142],[0.1609,0.5176],[0.1567,0.5198],[0.1522,0.5213],[0.1478,0.5228],[0.1433,0.5244],[0.1389,0.5263],[0.1344,0.5284],[0.13,0.5302],[0.1259,0.5328],[0.1225,0.5361],[0.1196,0.5397],[0.1173,0.5438],[0.115,0.5479],[0.1121,0.5522],[0.109,0.5564],[0.1056,0.5602],[0.1028,0.5641],[0.1009,0.5679],[0.0991,0.5722],[0.0969,0.5765],[0.0944,0.5807],[0.0918,0.5848],[0.0897,0.589],[0.0881,0.5933],[0.0861,0.5976],[0.0838,0.6017],[0.0811,0.6059],[0.0782,0.61],[0.0752,0.614],[0.0716,0.6168],[0.0677,0.6192],[0.0633,0.6215],[0.0589,0.6241],[0.0544,0.6267],[0.05,0.6276],[0.0456,0.6265],[0.0422,0.6236],[0.0397,0.6198],[0.0384,0.6156],[0.038,0.6111],[0.0378,0.6067],[0.0378,0.6022],[0.0378,0.5978],[0.0378,0.5933],[0.0381,0.5889],[0.0384,0.5852]],[[0.1518,0.6413],[0.1531,0.6384],[0.1547,0.6344],[0.1559,0.63],[0.1567,0.6256],[0.1562,0.6212],[0.1548,0.617],[0.1529,0.6129],[0.1511,0.6087],[0.1501,0.6044],[0.1499,0.6],[0.1502,0.5956],[0.1505,0.5911],[0.151,0.5867],[0.1516,0.5822],[0.1519,0.5778],[0.1527,0.5733],[0.1534,0.5689],[0.154,0.5644],[0.1544,0.56],[0.1544,0.5556],[0.1545,0.5511],[0.1548,0.5467],[0.1554,0.5422],[0.1566,0.5378],[0.1576,0.5333],[0.1588,0.5289],[0.1595,0.5252]],[[0.189,0.4501],[0.1862,0.4474],[0.1822,0.4444],[0.1778,0.4425],[0.1733,0.4418],[0.1693,0.442],[0.1665,0.4422]],[[0.2213,0.5587],[0.2198,0.5613],[0.2173,0.565],[0.2141,0.5692],[0.2107,0.5733],[0.2073,0.5774],[0.2044,0.5816],[0.2017,0.5857],[0.199,0.5899],[0.196,0.5937],[0.1933,0.5976],[0.1905,0.6013],[0.1876,0.6044],[0.1842,0.6067],[0.18,0.6084],[0.1756,0.6097],[0.1711,0.6109],[0.1667,0.6126],[0.1621,0.6144],[0.1584,0.6161]],[[0.2254,0.5536],[0.2278,0.5511],[0.2303,0.5474],[0.2325,0.5433],[0.2343,0.539],[0.2366,0.5352],[0.2392,0.5314],[0.2425,0.5285],[0.2458,0.5256],[0.2485,0.5223],[0.251,0.5188],[0.2526,0.5144],[0.2538,0.51],[0.2558,0.5059],[0.2581,0.5021],[0.2603,0.4982],[0.263,0.4944],[0.2656,0.4903],[0.269,0.4871],[0.2733,0.4844],[0.2775,0.4818],[0.2809,0.4786],[0.2831,0.4744],[0.2841,0.47],[0.2844,0.4684],[0.2851,0.471],[0.287,0.475],[0.2901,0.4802],[0.2944,0.4821],[0.2989,0.4822],[0.3033,0.483],[0.3078,0.4847],[0.3122,0.4857],[0.3164,0.4855],[0.3198,0.4831],[0.3229,0.4789],[0.3253,0.4744],[0.3276,0.47],[0.3305,0.4663],[0.3338,0.4633],[0.3378,0.4614],[0.3422,0.4599],[0.3467,0.4579],[0.3507,0.4556],[0.3535,0.4522],[0.3553,0.4486],[0.3563,0.4444],[0.3571,0.44],[0.3578,0.4356],[0.3584,0.4319]],[[0.3133,0.4979],[0.3133,0.4969],[0.3124,0.4982],[0.3109,0.5015],[0.3093,0.5071],[0.308,0.5122],[0.3072,0.5167],[0.3063,0.5211],[0.3053,0.5256],[0.3039,0.53],[0.3026,0.5344],[0.3012,0.5388],[0.299,0.5425],[0.2964,0.5458],[0.2936,0.5489],[0.2901,0.552],[0.2871,0.5556],[0.2835,0.559],[0.2823,0.5611],[0.2836,0.5627],[0.2859,0.5636]],[[0.381,0.508],[0.3838,0.5071],[0.3878,0.5062],[0.3922,0.5055],[0.3957,0.5044],[0.3979,0.5021],[0.399,0.4987],[0.3989,0.4944],[0.3989,0.49],[0.3989,0.4856],[0.3989,0.4811],[0.3989,0.4767],[0.3989,0.4722],[0.3989,0.4678],[0.3989,0.4633],[0.3981,0.4596],[0.3962,0.4571],[0.3931,0.4558],[0.3889,0.4556],[0.3844,0.4556],[0.38,0.4556],[0.3756,0.4556],[0.3711,0.4556],[0.3667,0.4556],[0.3624,0.4553],[0.3593,0.455]],[[0.4066,0.5076],[0.4056,0.5104],[0.4044,0.5144],[0.4033,0.5189],[0.4028,0.5233],[0.4043,0.5277],[0.4061,0.5311]],[[0.4021,0.4531],[0.4049,0.4519],[0.4084,0.4497],[0.4118,0.447],[0.4146,0.4433],[0.4165,0.4389],[0.4181,0.4344],[0.42,0.43],[0.4222,0.4256],[0.4243,0.4211],[0.4264,0.4167],[0.4281,0.4124],[0.4282,0.4086],[0.4279,0.4047],[0.4265,0.4014],[0.4252,0.3987]],[[0.4691,0.3524],[0.4673,0.3496],[0.4654,0.3456],[0.4641,0.3419]],[[0.4684,0.369],[0.467,0.3662],[0.4666,0.3627],[0.4679,0.3593],[0.4712,0.3571],[0.4756,0.356],[0.48,0.3556],[0.4844,0.3556],[0.4889,0.3556],[0.4933,0.3553],[0.4976,0.355],[0.5007,0.3547]],[[0.5507,0.2654],[0.5503,0.268],[0.5494,0.2717],[0.5479,0.2759],[0.5458,0.28],[0.5444,0.2844],[0.543,0.2889],[0.5418,0.2933],[0.5404,0.2978],[0.539,0.3022],[0.5376,0.3067],[0.5365,0.3111],[0.5359,0.3156],[0.5353,0.32],[0.535,0.3244],[0.5339,0.3283],[0.5318,0.3316],[0.5289,0.3345],[0.5253,0.3373],[0.5214,0.3404],[0.518,0.3441],[0.5144,0.348],[0.5105,0.3516],[0.5073,0.3551],[0.5049,0.3587],[0.5036,0.3623],[0.5031,0.3667],[0.5025,0.3711],[0.5019,0.3756],[0.5013,0.38],[0.5001,0.3844],[0.4987,0.3889],[0.4972,0.3933],[0.4956,0.3978],[0.4947,0.4022],[0.4933,0.4065],[0.4916,0.4107],[0.489,0.4144],[0.4859,0.4173],[0.4828,0.4205],[0.4801,0.4238],[0.4784,0.4278],[0.4776,0.4322],[0.477,0.4367],[0.4763,0.4411],[0.4751,0.4456],[0.4733,0.45],[0.4713,0.4544],[0.4693,0.4589],[0.4681,0.4633],[0.4676,0.4678],[0.467,0.4722],[0.4661,0.4767],[0.4648,0.4811],[0.4628,0.4854],[0.4601,0.4891],[0.4564,0.4923],[0.4522,0.4946],[0.4478,0.4964],[0.4433,0.4978],[0.4389,0.4984],[0.4344,0.4989],[0.43,0.4991],[0.4256,0.5002],[0.4211,0.5016],[0.4167,0.5031],[0.4122,0.5041],[0.4079,0.5044],[0.4044,0.5044]],[[0.4767,0.5135],[0.4749,0.5107],[0.4719,0.5058],[0.4687,0.5013],[0.4678,0.499],[0.4685,0.498],[0.4722,0.4993],[0.4767,0.5],[0.4811,0.5],[0.4856,0.4993],[0.49,0.4977],[0.4944,0.4956],[0.4989,0.493],[0.5029,0.4902],[0.5067,0.4875],[0.5106,0.4845],[0.5145,0.482],[0.5189,0.4796],[0.5233,0.4774],[0.5278,0.475],[0.5322,0.4727],[0.5364,0.4712],[0.5396,0.4711],[0.5415,0.4717]],[[0.5422,0.4765],[0.5421,0.4793],[0.541,0.4833],[0.5391,0.4878],[0.5367,0.4918],[0.5347,0.4946]],[[0.6321,0.4056],[0.6349,0.4053],[0.6389,0.4044],[0.6433,0.4035],[0.6478,0.4024],[0.6522,0.4014],[0.6567,0.4008],[0.6611,0.4001],[0.6653,0.3988],[0.6687,0.3966],[0.6713,0.3932],[0.673,0.3889],[0.6749,0.3844],[0.6768,0.38],[0.6788,0.3756],[0.6804,0.3711],[0.6812,0.3667],[0.6813,0.3622],[0.6808,0.3578],[0.679,0.354],[0.6761,0.351],[0.6722,0.3491],[0.6678,0.3483],[0.6633,0.348],[0.6589,0.3487],[0.6547,0.3507],[0.6505,0.3538],[0.6466,0.3578],[0.6433,0.3622],[0.6402,0.3667],[0.6379,0.3711],[0.6359,0.3756],[0.6343,0.38],[0.633,0.3844],[0.6321,0.3889],[0.6315,0.3933],[0.6305,0.3977],[0.6288,0.4013],[0.6262,0.4045],[0.6234,0.4078],[0.6213,0.4113],[0.6202,0.4156],[0.6199,0.42],[0.6194,0.4244],[0.6185,0.4289],[0.6173,0.4333],[0.6159,0.4376],[0.6136,0.4411],[0.6107,0.4439],[0.6067,0.4457],[0.6022,0.4473],[0.5978,0.4485],[0.5933,0.4504],[0.5889,0.4521],[0.5844,0.4538],[0.58,0.4553],[0.5756,0.4562],[0.5711,0.4581],[0.5667,0.4607],[0.5622,0.4636],[0.5578,0.4661],[0.5533,0.4675],[0.549,0.4677],[0.5457,0.4667],[0.5438,0.4644],[0.5431,0.461],[0.5436,0.4567],[0.5442,0.4522],[0.5452,0.4478],[0.5462,0.4433],[0.5472,0.4389],[0.5482,0.4344],[0.549,0.43],[0.5499,0.4256],[0.5514,0.4213],[0.553,0.4171],[0.5542,0.413],[0.5558,0.4088],[0.557,0.4044],[0.5589,0.4003],[0.5617,0.3964],[0.5641,0.3926],[0.5666,0.3887],[0.5683,0.3844],[0.5699,0.38],[0.5726,0.3756],[0.5748,0.3711],[0.5773,0.3667],[0.579,0.3622],[0.5796,0.3578],[0.5805,0.3533],[0.5817,0.3489],[0.5829,0.3444],[0.584,0.34],[0.584,0.336],[0.5824,0.3332],[0.5796,0.3316],[0.5756,0.3311],[0.5711,0.3311],[0.5667,0.3311],[0.5622,0.3311],[0.5568,0.3312],[0.55,0.3313],[0.5456,0.3313],[0.5435,0.3313],[0.5451,0.3312],[0.5479,0.3311]],[[0.5876,0.3284],[0.5904,0.3267],[0.5944,0.3244],[0.5983,0.3218],[0.6021,0.3187],[0.6059,0.315],[0.6094,0.311],[0.6124,0.3072],[0.6143,0.303],[0.6155,0.2989],[0.6163,0.2944],[0.617,0.29],[0.6182,0.2856],[0.6194,0.2811],[0.6203,0.2767],[0.621,0.2722],[0.6214,0.2678],[0.622,0.2633],[0.6229,0.2589],[0.6237,0.2544],[0.6241,0.25],[0.6237,0.2456],[0.6244,0.2444],[0.6266,0.2456],[0.6302,0.2487],[0.6356,0.2539],[0.6346,0.2542],[0.6324,0.2543]],[[0.6244,0.4599],[0.6244,0.4627],[0.6244,0.4667],[0.6221,0.468],[0.6202,0.4662],[0.6162,0.4653],[0.6112,0.4644],[0.6084,0.4676],[0.605,0.4713]],[[0.6176,0.3076],[0.6204,0.3082],[0.6244,0.3085],[0.6288,0.3078],[0.6322,0.3069]],[[0.6732,0.401],[0.676,0.4038],[0.68,0.4078],[0.6844,0.4122],[0.6889,0.4167],[0.693,0.4211],[0.6956,0.4254],[0.6959,0.4296],[0.6939,0.433],[0.69,0.4356],[0.6856,0.4378],[0.6811,0.4389],[0.6767,0.4402],[0.6722,0.4419],[0.6678,0.4437],[0.6633,0.4462],[0.6589,0.4481],[0.6544,0.4496],[0.65,0.451],[0.6456,0.4521],[0.6411,0.4539],[0.6367,0.4553],[0.6322,0.4561],[0.6278,0.4565],[0.6241,0.4555],[0.6213,0.4533],[0.6193,0.4499],[0.6182,0.4463]],[[0.6779,0.309],[0.6759,0.3031],[0.6748,0.297],[0.6757,0.2929],[0.6782,0.2904]],[[0.7079,0.284],[0.7037,0.2821],[0.7006,0.2813],[0.699,0.2817],[0.6987,0.2839],[0.6996,0.288],[0.6981,0.2915],[0.695,0.294],[0.6911,0.2953],[0.6867,0.2961],[0.6822,0.2967],[0.6778,0.2975],[0.6736,0.2989],[0.6695,0.3],[0.6653,0.3015],[0.6611,0.3026],[0.6567,0.3035],[0.6522,0.304],[0.6478,0.3043],[0.6434,0.3044],[0.64,0.3044]],[[0.6999,0.4332],[0.7004,0.436],[0.701,0.44],[0.7016,0.4446],[0.7025,0.4484],[0.7034,0.4509]],[[0.7412,0.3376],[0.7411,0.3404],[0.7416,0.3421],[0.7421,0.34],[0.7435,0.3356],[0.745,0.329],[0.7463,0.3249]],[[0.7899,0.3254],[0.7921,0.3271],[0.7933,0.3295],[0.7937,0.3321],[0.792,0.335],[0.789,0.339],[0.7866,0.3433],[0.7842,0.347],[0.7814,0.3496],[0.7776,0.3509],[0.7733,0.3511],[0.7689,0.3511],[0.7644,0.3511],[0.76,0.3511],[0.7556,0.3511],[0.7511,0.3513],[0.7467,0.3526],[0.7425,0.3548],[0.7388,0.3582],[0.736,0.3624],[0.7344,0.3667],[0.733,0.371],[0.7313,0.3752],[0.7287,0.3793],[0.7255,0.3835],[0.7224,0.3878],[0.7204,0.3922],[0.7186,0.3967],[0.7164,0.4011],[0.7147,0.4056],[0.7127,0.41],[0.7109,0.4144],[0.7087,0.4186],[0.7056,0.422],[0.7027,0.4242]],[[0.7903,0.429],[0.7907,0.4262],[0.7924,0.4222],[0.795,0.4182],[0.7973,0.4154]],[[0.7843,0.3543],[0.7843,0.3571],[0.784,0.3611],[0.7832,0.3656],[0.7824,0.37],[0.7822,0.3744],[0.7822,0.3789],[0.7822,0.3833],[0.7822,0.3878],[0.7822,0.3922],[0.7822,0.3967],[0.7827,0.4011],[0.784,0.4053],[0.7865,0.4084],[0.7902,0.4105],[0.7944,0.4113],[0.7989,0.411],[0.8033,0.4105],[0.8078,0.4092],[0.8122,0.4081],[0.8164,0.4064],[0.8202,0.4043],[0.8236,0.4018],[0.8264,0.3981],[0.8296,0.3948],[0.8327,0.3919],[0.8359,0.389],[0.8384,0.3859],[0.8404,0.3822],[0.8427,0.378],[0.845,0.3746]],[[0.2162,0.6713],[0.2173,0.6685],[0.2195,0.6651],[0.2226,0.6623],[0.2267,0.66],[0.2311,0.6583],[0.2356,0.6563],[0.24,0.6542],[0.2444,0.6519],[0.2489,0.6495],[0.2533,0.6475],[0.2578,0.6451],[0.2618,0.6427],[0.2656,0.64],[0.2695,0.6371],[0.2734,0.6346],[0.2777,0.633],[0.2819,0.631],[0.286,0.6293],[0.2901,0.6272],[0.2944,0.625],[0.2989,0.6228],[0.3033,0.6209],[0.3078,0.6195],[0.3121,0.6181],[0.3156,0.6161],[0.3189,0.6138],[0.3221,0.6116],[0.3256,0.6102],[0.3299,0.6093],[0.3339,0.6073],[0.3378,0.605],[0.3416,0.6027],[0.3456,0.6006],[0.3496,0.5989],[0.3538,0.5974],[0.3579,0.5959],[0.3616,0.5944],[0.3651,0.593],[0.3687,0.5913],[0.3723,0.5896],[0.3767,0.5887],[0.3811,0.5881],[0.3856,0.5872],[0.39,0.5863],[0.3944,0.5854],[0.3989,0.5847],[0.4033,0.5844],[0.4078,0.5841],[0.4122,0.5843],[0.4167,0.5856],[0.421,0.5882],[0.4241,0.5922],[0.4252,0.5967],[0.4246,0.6011],[0.4227,0.6056],[0.4206,0.61],[0.4185,0.6144],[0.4166,0.6189],[0.4141,0.6231],[0.4112,0.6262],[0.4077,0.6285],[0.4036,0.6306],[0.3996,0.6326],[0.396,0.6356],[0.3924,0.6387],[0.3885,0.6407],[0.3847,0.6431],[0.3814,0.6456],[0.3781,0.6487],[0.375,0.6527],[0.3716,0.6564],[0.3674,0.659],[0.3633,0.6613],[0.3589,0.6634],[0.3544,0.6652],[0.35,0.6669],[0.3456,0.6677],[0.3457,0.6685],[0.3473,0.67],[0.3501,0.6715]],[[0.431,0.5928],[0.4338,0.5922],[0.4375,0.5906],[0.4416,0.5887],[0.4458,0.5866],[0.4498,0.5846],[0.4536,0.5824],[0.457,0.5796],[0.46,0.5756],[0.4629,0.5711],[0.4658,0.5667],[0.4684,0.5622],[0.4707,0.5578],[0.4733,0.5539],[0.4763,0.5511],[0.4801,0.5495],[0.4844,0.549],[0.4887,0.5484],[0.4923,0.5468],[0.4956,0.5441],[0.4988,0.5408],[0.5023,0.5373],[0.5056,0.534],[0.5071,0.5305],[0.5073,0.5273],[0.5087,0.527],[0.5112,0.527],[0.5159,0.5275],[0.5209,0.5274],[0.524,0.5261]],[[0.5365,0.5704],[0.5351,0.5729],[0.5326,0.5756],[0.5295,0.5778],[0.5257,0.5793],[0.5216,0.5805],[0.5174,0.5819],[0.5133,0.584],[0.5089,0.5855],[0.5044,0.5871],[0.5,0.5893],[0.4956,0.5914],[0.4911,0.5933],[0.4867,0.5944],[0.4822,0.595],[0.4778,0.5956],[0.4733,0.5961],[0.4689,0.5956],[0.4644,0.5933],[0.4604,0.5904],[0.4576,0.5876]],[[0.541,0.5678],[0.5438,0.5678],[0.5478,0.5673],[0.5522,0.5667],[0.5567,0.5657],[0.5611,0.5638],[0.5656,0.5621],[0.5698,0.5597],[0.5739,0.5578],[0.5781,0.5566],[0.5822,0.5549],[0.5863,0.5529],[0.5884,0.5498],[0.5881,0.5456],[0.5896,0.5442],[0.5919,0.5441],[0.5963,0.545],[0.6022,0.5462],[0.6067,0.5456],[0.6107,0.5439],[0.6146,0.5414],[0.6184,0.5387],[0.6224,0.5361],[0.6267,0.5339],[0.631,0.5316],[0.6351,0.529],[0.6393,0.527],[0.6434,0.5258],[0.6478,0.5256],[0.6522,0.5253],[0.6567,0.5244],[0.6611,0.5226],[0.6656,0.5201],[0.67,0.5176],[0.6744,0.5156],[0.6789,0.5139],[0.6833,0.5127],[0.6878,0.5118],[0.6922,0.511],[0.6967,0.5096],[0.7011,0.5076],[0.7056,0.5047],[0.71,0.5021],[0.7144,0.5001],[0.7189,0.4987],[0.7233,0.4979],[0.7278,0.4968],[0.7322,0.4959],[0.7367,0.4952],[0.7411,0.4941],[0.7456,0.4929],[0.75,0.4917],[0.7544,0.4902],[0.7589,0.489],[0.7633,0.4879],[0.7678,0.4859],[0.7722,0.4843],[0.7767,0.4827],[0.7811,0.4816],[0.7856,0.4813],[0.79,0.4807],[0.7944,0.4801],[0.7988,0.4784],[0.8024,0.4764],[0.806,0.4751],[0.8095,0.4747],[0.8122,0.4754]],[[0.9144,0.3711],[0.9911,0.4633],[0.9144,0.5556],[0.8378,0.4633],[0.9144,0.3711]]];
const knitLogo = document.getElementById('knitLogo'), laserEl = document.getElementById('laser'), logoImg = knitLogo.querySelector('img');
let logoK = 0;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) { renderer = null; }

if (!renderer) {
  root.classList.add('no-gl');
  const follow = () => { const r = root.getBoundingClientRect(), vh = window.innerHeight; chapsOn(-r.top / vh < 0.5 ? 0 : 1); };
  window.addEventListener('scroll', follow, { passive: true }); window.addEventListener('resize', follow); follow();
}
else init();

function chapsOn(i) { chaps.forEach((c, j) => c.classList.toggle('is-on', j === i)); dots.forEach((d, j) => d.classList.toggle('is-on', j === i)); }
function threadColour() { const b = document.querySelector('.sw[aria-pressed="true"]'); const c = b && b.style.getPropertyValue('--c').trim(); return c && c !== '#17171a' ? c : '#0b6b47'; }

function init() {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = !coarse; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.035).texture; pm.dispose();
  scene.environmentIntensity = 0.42;
  const key = new THREE.DirectionalLight(0xffffff, 1.95); key.position.set(3.2, 5, 6); scene.add(key);
  const fill = new THREE.DirectionalLight(0xdfe4ff, 0.4); fill.position.set(-5, 1, 2); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 1.2); rim.position.set(-2, 4, -6); scene.add(rim);
  key.castShadow = !coarse; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.radius = 3;
  Object.assign(key.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 1, far: 20 }); key.shadow.camera.updateProjectionMatrix();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80); camera.position.set(0, 0, 6);
  // the swatches sit on a dark card in the thread colour, so the white yarn reads sharply against it
  const cardMat = new THREE.MeshStandardMaterial({ color: '#06140f', roughness: 0.78, metalness: 0 });
  function cardGeo(w, h, r = 0.45) {
    const sh = new THREE.Shape(), x = -w / 2, y = -h / 2;
    sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r); sh.lineTo(x + w, y + h - r); sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    sh.lineTo(x + r, y + h); sh.quadraticCurveTo(x, y + h, x, y + h - r); sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y);
    return new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 10 });
  }

  // scroll 1: terry
  const terry = terryPatch({ wales: 9, courses: 8 });
  const terryHolder = new THREE.Group(); terryHolder.add(terry); scene.add(terryHolder);
  // a glass heel: it drops onto the pile, sinks in, bounces and settles
  const PAD = { a: 2.7, b: 2.0, c: 0.9, x: 0.2, y: 0.1, z: 30, v: 0, on: false, lift: 0, done: false };
  // clear glass: almost invisible body, sharp highlights, and a bright rim where you look through its edge
  const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.0, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.0, transparent: true, opacity: 0.17, depthWrite: false, envMapIntensity: 3.4, specularIntensity: 1, side: THREE.FrontSide });
  const glassIn = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tint: { value: new THREE.Color('#ffffff') } },
    vertexShader: 'varying vec3 n; varying vec3 v; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 tint; varying vec3 n; varying vec3 v; void main(){ float f = 1. - abs(dot(normalize(n), normalize(v))); float rim = pow(f, 2.6); float line = smoothstep(.62, .9, f) * (1. - smoothstep(.93, 1., f)); gl_FragColor = vec4(mix(tint, vec3(1.), .82), min(1., rim * .85 + line * .6)); }' });
  const pad = new THREE.Group(), padGeo = new THREE.SphereGeometry(1, 96, 48);
  const padIn = new THREE.Mesh(padGeo, glassIn), padOut = new THREE.Mesh(padGeo, glass); padIn.renderOrder = 2; padOut.renderOrder = 3;
  const padSh = new THREE.Mesh(padGeo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); padSh.castShadow = !coarse;   // only its shadow
  pad.add(padIn, padOut, padSh); pad.scale.set(PAD.a, PAD.b, PAD.c); terry.add(pad);
  const terryRows = terry.userData.fabric.children;

  // scroll 2: rib
  const N = coarse ? 12 : 15, RW = coarse ? 13 : 16;
  const rib = ribPatch({ wales: RW, courses: N, accentRow: Math.floor(N / 2), accent: threadColour() });
  const ribHolder = new THREE.Group(); ribHolder.add(rib); scene.add(ribHolder);

  const ribRows = rib.userData.rows, accentMesh = ribRows[rib.userData.accentRow];
  // a bright bead runs along the one coloured yarn, so the eye can follow a single thread through the knit
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  const beadLight = new THREE.PointLight(0xffffff, 0, 3.2, 1.6); bead.add(beadLight); rib.add(bead);
  const tmp = new THREE.Vector3();
  function ringCentre(mesh, u, out) {       // the centre line of a yarn, read back from its tube
    const { tubular, radial } = mesh.userData, pos = mesh.geometry.attributes.position, i = Math.round(clamp(u) * tubular), w = radial + 1;
    out.set(0, 0, 0); for (let j = 0; j < radial; j++) { tmp.fromBufferAttribute(pos, i * w + j); out.add(tmp); } return out.multiplyScalar(1 / radial);
  }
  function draw(mesh, f) { const n = mesh.geometry.index.count; mesh.geometry.setDrawRange(0, Math.floor(n * clamp(f) / 6) * 6); mesh.visible = f > 0.001; }
  function setThread() { const c = threadColour(); rib.userData.setColours('#f3f2ee', '#f3f2ee'); knitLogo.style.setProperty('--lc', c === '#17171a' ? '#0b6b47' : c); bead.material.color.set(c).lerp(new THREE.Color('#ffffff'), 0.35); beadLight.color.set(c); glassIn.uniforms.tint.value.set(c); }
  setThread();
  document.querySelectorAll('.sw').forEach(b => b.addEventListener('click', () => setTimeout(setThread, 0)));

  /* ---------- which scroll we are on ---------- */
  // the light's route as one polyline with distances; the picture is shown slightly enlarged and shifted, so the route is too
  const IMG = { k: 1, dx: 0 }, route = []; { let len = 0; ROUTE.forEach((st, k) => { let L = 0; st.forEach((q, i) => { if (i) L += Math.hypot(q[0] - st[i - 1][0], q[1] - st[i - 1][1]); }); if (L < 0.04 && k < ROUTE.length - 1) return;   /* skip the tiny spurs, so the light flows instead of doubling back */
    st.forEach((q, i) => { const x = (q[0] - 0.5) * IMG.k + 0.5 + IMG.dx, y = (q[1] - 0.5) * IMG.k + 0.5; if (i) len += Math.hypot(x - route[route.length - 1].x, y - route[route.length - 1].y); route.push({ x, y, s: len, pen: i > 0 }); }); len += 0.03; }); route.total = len; }
  let ri = 0; const lz = { x: -1, y: -1 };
  let step = -1, prev = -1, t0 = 0, inView = false, raf = 0, hold = 0, holdT = 0, dragging = false, dragX = 0, pull = 0, pullT = 0;
  function measure() {
    const r = root.getBoundingClientRect(), vh = window.innerHeight;
    inView = r.top < vh * 0.98 && r.bottom > vh * 0.02;
    const want = r.top > vh * 0.55 ? -1 : (-r.top / vh < 0.5 ? 0 : 1);
    if (want !== step) { prev = step; step = want; t0 = performance.now(); chapsOn(step); root.dataset.step = step; }
    if (inView && !raf) raf = requestAnimationFrame(frame);
  }
  window.addEventListener('scroll', measure, { passive: true }); window.addEventListener('resize', () => { size(); measure(); });

  // the canvas covers the whole stage; the fabric sits where the (invisible) slot is, and is free to spill out of it
  let unit = 1, fit = 2;
  function setFov(v) { if (Math.abs(camera.fov - v) > 0.01) { camera.fov = v; camera.updateProjectionMatrix(); } }
  function size() {
    const W = stage.clientWidth, H = stage.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (W < 2 || H < 2) return;
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    const sr = stage.getBoundingClientRect(), l = lens.getBoundingClientRect();
    const cx = l.left - sr.left + l.width / 2, cy = l.top - sr.top + l.height / 2;
    camera.aspect = W / H; camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H); camera.updateProjectionMatrix();
    unit = l.width / H;
    fit = 2 * Math.min(W - cx - 12, l.width * 0.62) / H * 3.215;   // widest a swatch may be, in world units, and still sit whole on the stage
  }

  /* ---------- touch: press the loops, pull the rib ---------- */
  lens.addEventListener('pointerdown', e => { dragging = true; dragX = e.clientX; holdT = 1; lens.setPointerCapture(e.pointerId); });
  lens.addEventListener('pointermove', e => { if (dragging && step === 1) pullT = clamp(Math.abs(e.clientX - dragX) / (lens.clientWidth * 0.45)); });
  const up = () => { dragging = false; holdT = 0; pullT = 0; };
  lens.addEventListener('pointerup', up); lens.addEventListener('pointercancel', up);

  /* ---------- the ring on the sock and the thread to the magnifier ---------- */
  const spot = { x: 0, y: 0, on: 0 };
  function linkUp(dt, lensK) {
    const s = stage.getBoundingClientRect(), p = photo.getBoundingClientRect(), l = lens.getBoundingClientRect();
    const i = Math.max(0, step), lk2 = i === 1 ? logoK : 0, tx = p.left - s.left + lerp(SPOT[i][0], LOGO[0], lk2) * p.width, ty = p.top - s.top + lerp(SPOT[i][1], LOGO[1], lk2) * p.height;
    const k = 1 - Math.exp(-dt * 7);
    if (!spot.on) { spot.x = tx; spot.y = ty; } spot.x += (tx - spot.x) * k; spot.y += (ty - spot.y) * k;
    spot.on += ((step >= 0 ? 1 : 0) - spot.on) * k;
    const rr = Math.max(14, p.width * 0.075);
    ring.setAttribute('cx', spot.x.toFixed(1)); ring.setAttribute('cy', spot.y.toFixed(1)); ring.setAttribute('r', Math.max(0, rr * (0.6 + 0.4 * spot.on)).toFixed(1));
    const inL = step === 1, cx = l.left - s.left + (inL ? loupe.offsetLeft : l.width / 2), cy = l.top - s.top + (inL ? loupe.offsetTop : l.height / 2), dx = cx - spot.x, dy = cy - spot.y, L = Math.hypot(dx, dy) || 1;
    const ax = spot.x + dx / L * rr, ay = spot.y + dy / L * rr, er = inL ? loupe.offsetWidth / 2 + 14 : l.width * 0.4, bx = cx - dx / L * er, by = cy - dy / L * er;
    const sag = Math.min(60, L * 0.12);
    link.setAttribute('d', `M${ax.toFixed(1)} ${ay.toFixed(1)} Q${((ax + bx) / 2).toFixed(1)} ${((ay + by) / 2 + sag).toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`);
    svg.style.opacity = (spot.on * clamp(lensK * 1.4)).toFixed(3);
    link.style.stroke = ring.style.stroke = threadColour();
  }

  let last = performance.now();
  function frame(now) {
    raf = 0; const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;
    let s = (now - t0) / 1000; if (reduce) s = 99;
    hold += (holdT - hold) * (1 - Math.exp(-dt * 9)); pull += (pullT - pull) * (1 - Math.exp(-dt * 9));

    const sw = prev >= 0 && step >= 0 && s < 0.5;                 // changing between the two
    const showT = (sw && s < 0.26) ? prev : step;                  // which fabric is on stage
    let lensK = step < 0 ? 1 - ease(s / 0.35) : (prev < 0 ? ease((s - 0.1) / 0.5) : 1 - Math.sin(Math.PI * clamp(s / 0.5)));
    if (reduce) lensK = step < 0 ? 0 : 1;
    cv.style.opacity = clamp(lensK).toFixed(3);
    // step 2 lives inside the magnifier: the canvas is cut to its circle and the dark glass sits behind it
    const inLoupe = showT === 1, lk = inLoupe ? Math.max(0.001, clamp(lensK)) : 0.001;
    loupe.style.transform = loupeHi.style.transform = `translate(-50%,-50%) scale(${lk.toFixed(4)})`;
    loupe.style.opacity = loupeHi.style.opacity = inLoupe ? clamp(lensK * 1.6).toFixed(3) : '0';
    if (inLoupe) {
      const sr = stage.getBoundingClientRect(), l = lens.getBoundingClientRect();
      cv.style.clipPath = `circle(${Math.max(0, loupe.offsetWidth / 2 * lk - 0.5).toFixed(1)}px at ${(l.left - sr.left + loupe.offsetLeft).toFixed(1)}px ${(l.top - sr.top + loupe.offsetTop).toFixed(1)}px)`;
    } else cv.style.clipPath = 'none';
    lens.style.setProperty('--blob', (showT === 0 && step === 0 ? clamp(lensK) : 0).toFixed(3));
    linkUp(dt, lensK);

    terryHolder.visible = showT === 0; ribHolder.visible = showT === 1;
    const a = showT === step ? (sw ? s - 0.26 : s) : 99;         // seconds this fabric has been playing

    if (terryHolder.visible) {
      // 1 the base knits in, 2 the pile stands up in a wave, 3 a heel lands twice, 4 it springs back
      const knit = ease((a - 0.35) / 1.2), rise = clamp((a - 1.15) / 1.1);
      terryRows.forEach((m, j) => draw(m, clamp(knit * 1.6 - (j / terryRows.length) * 0.6)));
      terry.userData.pileMesh.visible = rise > 0.001;
      // the glass: gravity, the pile pushing back, a little friction, so it lands, sinks, bounces and comes to rest
      if (a < 2.4) { PAD.done = false; if (hold < 0.3) { PAD.on = false; PAD.z = 30; } }
      if (a >= 2.4 && a < 90 && !PAD.done) { PAD.done = true; PAD.on = true; PAD.z = 6.2; PAD.v = 0; PAD.age = 0; PAD.lift = 4.2; }
      if (hold > 0.3 && !PAD.on) { PAD.on = true; PAD.z = 6.2; PAD.v = 0; PAD.age = 0; }
      if (hold > 0.3) PAD.lift = (PAD.age || 0) + 0.7;
      if (PAD.on) {
        PAD.age = (PAD.age || 0) + dt; const up = PAD.age > PAD.lift, n = 4, h = dt / n;
        for (let i = 0; i < n; i++) {
          const pen = 0.7 - (PAD.z - PAD.c); let acc = up ? 26 : -30 - 46 * hold;
          if (pen > 0) acc += 42 * pen * (1 + 3 * pen) - (PAD.v < 0 ? 16 : 2) * PAD.v;
          PAD.v += acc * h; PAD.z += PAD.v * h;
          if (PAD.z - PAD.c < 0.2) { PAD.z = PAD.c + 0.2; PAD.v = Math.max(0, PAD.v); }
        }
        if (PAD.z > 26) PAD.on = false;
      }
      pad.visible = PAD.on; pad.position.set(PAD.x, PAD.y, PAD.z);
      pad.rotation.set(0.05 * Math.sin(t * 1.3), 0.04 * Math.cos(t * 1.1), 0);
      terry.userData.setPad(PAD.on ? PAD : null, t, rise >= 1 ? 1 : back(rise), reduce ? 0 : dt);
      terryHolder.scale.setScalar(fit / 9.8);
      terryHolder.rotation.set(-0.9 + 0.03 * Math.sin(t * 0.3), lerp(-0.38, 0.16, ease(a / 7)) + Math.sin(t * 0.22) * 0.03, 0);
      terryHolder.position.set(0, -0.06 * unit, 0);
    }
    if (!ribHolder.visible) setFov(30);
    if (step !== 1) { logoK = 0; root.classList.remove('is-logo'); }
    if (ribHolder.visible) {
      // the knit is simply there, all white: it is pulled open and pulls itself back. Then the magnifier goes to the logo.
      ribRows.forEach(m => draw(m, 1));
      const o1 = ease((a - 0.7) / 1.1), rel = spring((a - 2.3) / 1.0), moving = a > T_MOVE - 0.15;
      let open = o1 * (1 - 0.72 * rel);
      open = reduce ? 0 : clamp(Math.max(open, moving ? 0 : pull)) * (1 - ease((a - T_MOVE + 0.5) / 0.5));
      rib.userData.setOpen(open);
      const turn = 0;
      logoK = ease((a - T_MOVE) / 0.9); root.classList.toggle('is-logo', moving);
      // inside the magnifier the camera opens up so that the circle covers exactly what the whole view used to: same framing, same perspective
      const f = loupe.offsetWidth / stage.clientHeight, wpp = 3.215 / loupe.offsetWidth;
      setFov(2 * Math.atan(Math.tan(Math.PI / 12) / f) * 180 / Math.PI);
      ribHolder.scale.setScalar(0.5 - 0.1 * open);
      ribHolder.rotation.set(lerp(0.04, 0.36, turn), lerp(-0.1, -0.82, turn) + Math.sin(t * 0.4) * 0.025, 0);
      ribHolder.position.set((loupe.offsetLeft - lens.clientWidth / 2) * wpp, -(loupe.offsetTop - lens.clientHeight / 2) * wpp, 0);
      bead.visible = false; beadLight.intensity = 0;
    }
    // the woven logo: a close-up picture inside the magnifier, with the light travelling along its letters
    { const on = step === 1 && showT === 1 && logoImg.complete && logoImg.naturalWidth > 0, k = on ? ease((a - T_MOVE - 0.45) / 0.7) : 0; knitLogo.style.opacity = k.toFixed(3); if (on) cv.style.opacity = (clamp(lensK) * (1 - k)).toFixed(3);   // the 3D knit hands over to the picture
      const LOOP = 8.2, w = a - T_MOVE - 1.3, u = on && !reduce && w > 0 ? (w % LOOP) / (LOOP - 1.2) : -1;
      if (u >= 0 && u <= 1) { const d = u * route.total; if (d < route[ri].s) ri = 0; while (ri < route.length - 2 && route[ri + 1].s <= d) ri++;
        const p0 = route[ri], p1 = route[ri + 1], f = p1.pen ? clamp((d - p0.s) / Math.max(1e-5, p1.s - p0.s)) : 1, tx = lerp(p0.x, p1.x, f), ty = lerp(p0.y, p1.y, f);
        if (u < 0.01 || lz.x < 0) { lz.x = tx; lz.y = ty; } else { const e = 1 - Math.exp(-dt * 22); lz.x += (tx - lz.x) * e; lz.y += (ty - lz.y) * e; }
        const D = knitLogo.clientWidth; laserEl.style.fontSize = Math.max(4.5, D * 0.028).toFixed(1) + 'px'; laserEl.style.transform = `translate(${(lz.x * D).toFixed(1)}px,${(lz.y * D).toFixed(1)}px)`;
        laserEl.style.opacity = (clamp(u * 40) * clamp((1 - u) * 40) * k).toFixed(3); }
      else { laserEl.style.opacity = '0'; lz.x = -1; }
    }
    renderer.render(scene, camera);
    if (inView) raf = requestAnimationFrame(frame);
  }
  if ('ResizeObserver' in window) new ResizeObserver(() => { size(); if (!raf) raf = requestAnimationFrame(frame); }).observe(stage);
  size(); measure();
}
