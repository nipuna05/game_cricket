/* Extra team categories: women's internationals, franchise leagues, Sri Lankan clubs.
   Squads were read from ESPNcricinfo (Dec 2026). Ratings are approximate game ratings, derived from role
   (players who also appear in the men's international pool keep those hand-set ratings). */
(function (root) {
  const D = root.CricketData || require('./data.js');
  const WOMEN = `AUSW|Australia Women|Phoebe Litchfield.Bs.2TO~Beth Mooney.K.2TO~Georgia Voll.Bs.2TO~Tahlia Wilson.Km.2~Sophie Molineux.As.2T~Ashleigh Gardner.As.2TO~Kim Garth.Af.2TO~Lucy Hamilton.Af.2T~Alana King.As.2TO~Tahlia McGrath.Am.2TO~Ellyse Perry.Af.2TO~Georgia Wareham.As.2TO~Darcie Brown.Wf.2T~Nicola Carey.Wm.2O~Megan Schutt.Wf.2O~Alyssa Healy.K.T~Annabel Sutherland.Af.TO~Rachel Trenaman.As.T~Maitlan Brown.Wm.T
ENGW|England Women|Sophia Dunkley.Bs.2~Amy Jones.K.2TO~Heather Knight.Bs.2TO~Danni Wyatt-Hodge.Bs.2~Nat Sciver-Brunt.Am.2TO~Charlie Dean.As.2O~Alice Capsey.As.2TO~Dani Gibson.Am.2O~Freya Kemp.Am.2O~Lauren Bell.Wf.2TO~Tilly Corteen-Coleman.Ws.2TO~Sophie Ecclestone.Ws.2TO~Lauren Filer.Wf.2TO~Linsey Smith.Ws.2O~Issy Wong.Wf.2TO~Tammy Beaumont.B.T~Maia Bouchier.Bm.TO~Eleanor Threlkeld.K.T~Emma Lamb.As.TO~Mady Villiers.As.T~Grace Potts.Wm.T~Kira Chathli.K.O~Mahika Gaur.Af.O~Jodi Grewcock.As.O~Em Arlott.Wm.O
INDW|India Women|Smriti Mandhana.Bm.2TO~Richa Ghosh.Km.2TO~Gunalan Kamalini.Ks.2~Niki Prasad.Bs.2~Jemimah Rodrigues.Bs.2TO~Shafali Verma.As.2TO~Harmanpreet Kaur.As.2TO~Amanjot Kaur.Am.2~Sayali Satghare.Af.2TO~Deepti Sharma.As.2TO~Anushka Sharma.As.2~Kranti Gaud.Wf.2TO~Prema Rawat.Ws.2~Arundhati Reddy.Wf.2~Renuka Singh.Wf.2~Nandani Sharma.Wf.2TO~Shree Charani.Ws.2TO~Yastika Bhatia.K.TO~Harleen Deol.Bs.TO~Pratika Rawal.Bs.TO~Sneh Rana.As.T~Jintimani Kalita.Wf.TO~Vaishnavi Sharma.Ws.O
RSAW|South Africa Women|Laura Wolvaardt.B.2TO~Tazmin Brits.B.2O~Sinalo Jafta.K.2TO~Faye Tunnicliffe.K.2~Yasmeen Khan.Bm.2~Anneke Bosch.Am.2O~Nadine de Klerk.Am.2O~Annerie Dercksen.Am.2TO~Marizanne Kapp.Am.2TO~Seshnie Naidu.As.2~Kayla Reyneke.As.2~Chloe Tryon.As.2~Ayabonga Khaka.Wm.2O~Eliz-Mari Marx.Wm.2T~Nonkululeko Mlaba.Ws.2TO~Tumi Sekhukhune.Wm.2O~Karabo Meso.K.TO~Sune Luus.As.TO~Nondumiso Shangase.As.TO~Oluhle Siyo.Am.T~Miane Smit.As.T~Nthabiseng Nini.Wm.T~Luyanda Nzuza.Ws.T~Alexandra Candler.Bm.TO
NZLW|New Zealand Women|Maddy Green.Bs.2O~Polly Inglis.Km.2O~Bella James.B.2O~Georgia Plimmer.Bm.2O~Izzy Sharp.B.2O~Melie Kerr.As.2O~Flora Devonshire.As.2~Brooke Halliday.Am.2O~Nensi Patel.As.2O~Bree Illing.Wm.2~Jess Kerr.Wm.2O~Rosemary Mair.Wm.2O~Hannah Rowe.Wm.2O~Emma McLeod.As.O~Kayley Knight.Wm.O
PAKW|Pakistan Women|Ayesha Zafar.Bs.2O~Gull Feroza.K.2O~Muneeba Ali.K.2O~Najiha Alvi.K.2O~Sadaf Shamas.Bm.2O~Shawaal Zulfiqar.Bs.2O~Sidra Amin.Bf.2O~Fatima Sana.Am.2O~Syeda Aroob Shah.As.2O~Momina Riasat.Ws.2O~Nashra Sandhu.Ws.2O~Tasmia Rubab.Wf.2O~Tuba Hassan.Ws.2O~Umm-e-Hani.Ws.2O~Waheeda Akhtar.Wf.2O
SLW|Sri Lanka Women|Imesha Dulani.B.2O~Vishmi Gunaratne.Bf.2O~Kaushini Nuthyangana.K.2~Sanjana Kavindi.B.2~Hasini Perera.Bf.2O~Harshitha Samarawickrama.Bm.2O~Nilakshika Silva.Bm.2O~Chamari Athapaththu.As.2O~Kavisha Dilhari.As.2O~Rashmika Sewwandi.Af.2O~Kawya Kavindi.Wf.2O~Sugandika Kumari.Ws.2~Malki Madara.Wm.2O~Nimasha Meepage.Ws.2O~Chamudi Praboda.Ws.2~Hansima Karunaratne.Bm.O~Anushka Sanjeewani.K.O~Dewmi Vihanga.As.O~Inoka Ranaweera.Ws.O~Chethana Vimukthi.Wf.O
WIW|West Indies Women|Eboni Brathwaite.B.2O~Shemaine Campbelle.Kf.2O~Mandy Mangru.Ks.2O~Stafanie Taylor.Bs.2O~Hayley Matthews.As.2O~Chinelle Henry.Af.2O~Jahzara Claxton.Af.2O~Deandra Dottin.Af.2O~Jannillea Glasgow.Af.2O~Realeanna Grimmond.Am.2O~Zaida James.As.2O~Aaliyah Alleyne.Wm.2O~Afy Fletcher.Ws.2O~Karishma Ramharack.Ws.2O
BANW|Bangladesh Women|Nigar Sultana.K.2O~Dilara Akter.K.2O~Juairiya Ferdous.K.2O~Sobhana Mostary.Bs.2O~Sarmin Sultana.B.2~Sharmin Akhter.B.2O~Sumaiya Akther.K.2O~Rabeya Khan.As.2O~Ritu Moni.Am.2O~Shorna Akter.As.2O~Nahida Akter.Ws.2O~Fahima Khatun.Ws.2~Fariha Trisna.Wm.2~Marufa Akter.Wf.2~Sultana Khatun.Ws.2~Murshida Khatun.B.O~Shathi Rani.B.O~Disha Biswas.Af.O~Habiba Islam.Wm.O~Jannatul Ferdus.Ws.O~Afia Ashima.Bs.O
IREW|Ireland Women|Christina Coulter Reilly.K.2O~Amy Hunter.K.2O~Rebecca Stokell.Bf.2O~Gaby Lewis.As.2O~Laura Delany.Am.2~Arlene Kelly.Am.2O~Leah Paul.As.2O~Orla Prendergast.Af.2O~Ava Canning.Wm.2~Alana Dalzell.Wm.2~Louise Little.Wm.2O~Aimee Maguire.Ws.2~Jane Maguire.Wm.2O~Lara McBride.Ws.2O~Cara Murray.Ws.2O~Georgina Dempsey.Am.O~Kia McCartney.As.O~Alice Tector.Am.O`;
  const FRANCHISE = `IPL|CSK|Chennai Super Kings|#f2c200|Dewald Brevis.Bs~Ruturaj Gaikwad.Bs~Kartik Sharma.K~Sarfaraz Khan.Bs~Ayush Mhatre.Bs~Urvil Patel.K~Sanju Samson.K~Shivam Dube.Am~Jack Edwards.Af~Ramakrishna Ghosh.Af~Shreyas Gopal.As~Anshul Kamboj.Af~Liam Livingstone.As~Jamie Overton.Af~Rahul Chahar.Ws~Gurjapneet Singh.Wf~Akeal Hosein.Ws~Mukesh Choudhary.Wm~Noor Ahmad.Ws
IPL|DC|Delhi Capitals|#1d5fd6|David Miller.Bs~Rishabh Pant.K~KL Rahul.K~Prithvi Shaw.Bs~Tristan Stubbs.Ks~Axar Patel.As~Sameer Rizvi.As~Ashutosh Sharma.A~Madhav Tiwari.Af~Auqib Nabi.Wm~Kyle Jamieson.Wf~Mukesh Kumar.Wm~Lungi Ngidi.Wf~Vipraj Nigam.Ws~Tripurana Vijay.Ws~Zeeshan Ansari.Ws
IPL|GT|Gujarat Titans|#1b2133|Anuj Rawat.K~Tom Banton.Ks~Jos Buttler.K~Kumar Kushagra.K~Sai Sudharsan.Bs~Shubman Gill.Bs~Jason Holder.Af~Harshal Patel.Am~Glenn Phillips.As~Rashid Khan.As~Nishant Sindhu.As~Manav Suthar.As~Rahul Tewatia.As~Washington Sundar.As~Arshad Khan.Wf~Ashok Sharma.Wf~Gurnoor Brar.Wf~Prasidh Krishna.Wf~Kagiso Rabada.Wf~Sai Kishore.Ws~Jayant Yadav.Ws
IPL|LSG|Lucknow Super Giants|#00a3e0|Abdul Samad.Bs~Akshat Raghuwanshi.Bs~Mukul Choudhary.K~Josh Inglis.K~Aiden Markram.Bs~Mitchell Marsh.Bm~Nicholas Pooran.Ks~Ayush Badoni.As~Sam Curran.Af~Arshin Kulkarni.Am~Shahbaz Ahmed.As~Akash Singh.Wf~Kuldeep Yadav.Ws~Mohsin Khan.Wf~Prince Yadav.Wf~Digvesh Rathi.Ws~Arjun Tendulkar.Wf~Mayank Yadav.Wf
IPL|MI|Mumbai Indians|#004ba0|Quinton de Kock.K~Naman Dhir.Bs~Ryan Rickelton.K~Sherfane Rutherford.Bf~Rohit Sharma.Bs~Suryakumar Yadav.Bm~Raj Bawa.Af~Corbin Bosch.Af~Will Jacks.As~Mitchell Santner.As~Shardul Thakur.Am~Tilak Varma.As~Arshdeep Singh.Wf~Ashwani Kumar.Wm~Jasprit Bumrah.Wf~Raghu Sharma.Ws
IPL|PBKS|Punjab Kings|#d71920|Priyansh Arya.Bs~Harnoor Singh.Bs~Shreyas Iyer.Bs~Prabhsimran Singh.K~Vishnu Vinod.K~Azmatullah Omarzai.Af~Cooper Connolly.As~Musheer Khan.As~Hardik Pandya.Af~Shashank Singh.Am~Marcus Stoinis.Am~Suryansh Shedge.Af~Marco Jansen.Af~Xavier Bartlett.Wf~Yuzvendra Chahal.Ws~Ben Dwarshuis.Wf~Harpreet Brar.Ws~Vijaykumar Vyshak.Wm~Yash Thakur.Wf
IPL|RCB|Royal Challengers Bengaluru|#c8102e|Rajat Patidar.Bs~Jordan Cox.K~Tim David.Bs~Virat Kohli.Bm~Devdutt Padikkal.Bs~Phil Salt.Ks~Jitesh Sharma.K~Kanishk Chouhan.As~Venkatesh Iyer.Am~Krunal Pandya.As~Romario Shepherd.Af~Abhinandan Singh.Wf~Jacob Duffy.Wf~Josh Hazlewood.Wf~Bhuvneshwar Kumar.Wm~Vicky Ostwal.Ws~Rasikh Salam.Wf~Suyash Sharma.Ws~Nuwan Thushara.Wf~Yash Dayal.Wf
IPL|SRH|Sunrisers Hyderabad|#f26522|Salil Arora.K~Ishan Kishan.Ks~Heinrich Klaasen.Ks~Ravichandran Smaran.Bs~Aniket Verma.Bf~Abhishek Sharma.As~Brydon Carse.Af~Harsh Dubey.As~Krains Fuletra.As~Nitish Kumar Reddy.Af~Shivang Kumar.As~Pat Cummins.Wf~Khaleel Ahmed.Wf~Nathan Ellis.Wf~Praful Hinge.Wf~Eshan Malinga.Wf~T Natarajan.Wm~Sakib Hussain.Wm
BBL|ADS|Adelaide Strikers|#0b5fd1|Alex Carey.K~Harjas Singh.Bm~Mackenzie Harvey.Bf~Thomas Kelly.B~Jason Sangha.Bs~Mark Chapman.As~Liam Scott.Af~Matthew Short.As~Ben Stokes.Af~Jerrssis Wadia.As~Haris Rauf.Wf~Nathan McAndrew.Wf~Lloyd Pope.Ws~Tom Straker.Wm~Henry Thornton.Wf
BBL|HBH|Hobart Hurricanes|#5b2a86|Tim David.Bs~Nick Hobson.Bm~Shai Hope.K~Ben McDermott.Km~Tim Ward.B~Jake Weatherald.Bs~Nikhil Chaudhary.As~Mitchell Owen.Am~Beau Webster.Am~Marcus Bean.Wf~Iain Carlisle.Wm~Nathan Ellis.Wf~Riley Meredith.Wf~Will Prestwidge.Wf~Billy Stanlake.Wf~Adam Zampa.Ws
BBL|MLR|Melbourne Renegades|#d71920|Jonny Bairstow.Km~Josh Brown.Bm~Jake Fraser-McGurk.Bs~Caleb Jewell.B~Michael Bracewell.As~Harry Dixon.As~Oliver Peake.As~Tom Rogers.Af~Will Sutherland.Af~Michael Archer.Ws~Jason Behrendorff.Wf~Brendan Doggett.Wf~Sam Elliott.Wm~Ben Manenti.Ws~Mustafizur Rahman.Wf~Callum Stow.Ws
BBL|MLS|Melbourne Stars|#2e9b3f|Finn Allen.B~Hilton Cartwright.Bm~Sam Harper.K~Campbell Kellaway.Bs~Blake Macdonald.Bm~Glenn Maxwell.As~Craig Overton.Af~Jamie Overton.Af~Tom Rogers.Af~Marcus Stoinis.Am~Austin Anlezark.Wm~Liam Hatcher.Wf~Todd Murphy.Ws~Peter Siddle.Wf~Mark Steketee.Wf~Mitchell Swepson.Ws~Tom Whitney.Wf
BBL|SYS|Sydney Sixers|#e6007e|Oliver Davies.Bs~Riley Kingsell.B~Josh Philippe.K~Tim Seifert.K~Lachlan Shaw.B~Jordan Silk.B~Steven Smith.Bs~Sean Abbott.Af~Joel Davies.As~Jack Edwards.Af~Hayden Kerr.Af~Jake Scott.Af~Jafer Chohan.Ws~Ben Dwarshuis.Wf~Chris Jordan.Wf~Fergus O'Neill.Wf~Corey Rocchiccioli.Ws
BBL|SYT|Sydney Thunder|#e5e600|Cameron Bancroft.K~Sam Billings.K~Hugo Burdon.Bf~Matthew Gilkes.K~Sam Konstas.Bs~Nic Maddinson.Bs~David Warner.Bs~Chris Green.As~Aidan O'Connor.Af~William Salzmann.Af~Daniel Sams.Af~Wes Agar.Wf~Trent Boult.Wf~Lockie Ferguson.Wf~Ryan Hadley.Wf~Harry Hoekstra.Wm~Tanveer Sangha.Ws
IPL|KKR|Kolkata Knight Riders|#3a225d|Rinku Singh.Bs~Finn Allen.B~Manish Pandey.Bm~Rovman Powell.Bf~Angkrish Raghuvanshi.Bs~Ramandeep Singh.Bm~Sarthak Ranjan.Bs~Tim Seifert.K~Cameron Green.Af~Sunil Narine.As~Anukul Roy.As~Vaibhav Arora.Wf~Saurabh Dubey.Wf~Harshit Rana.Wf~Kartik Tyagi.Wf~Prashant Solanki.Ws~Varun Chakravarthy.Ws
IPL|RR|Rajasthan Royals|#ea1a85|Riyan Parag.Bs~Aman Rao.B~Shubham Dubey.Bs~Yashasvi Jaiswal.Bs~Dhruv Jurel.Ks~Lhuan-dre Pretorius.K~Vaibhav Sooryavanshi.Bs~Donovan Ferreira.As~Ravindra Jadeja.As~Dasun Shanaka.Am~Jofra Archer.Wf~Brijesh Sharma.Wm~Nandre Burger.Wf~Sushant Mishra.Wf~Mohammed Shami.Wf~Ravi Bishnoi.Ws~Sandeep Sharma.Wm~Manimaran Siddharth.Ws~Yash Raj Punja.Ws
BBL|BRH|Brisbane Heat|#e8453c|Max Bryant.Bm~Lachlan Hearne.Bs~Bevon Jacobs.Bm~Usman Khawaja.Bm~Marnus Labuschagne.Bf~Nathan McSweeney.Bs~Jimmy Peirson.K~Matt Renshaw.Bs~Tim Robinson.Bm~Hugh Weibgen.Bs~Tom Curran.Af~Michael Neser.Af~Jack Wildermuth.Af~Thomas Balkin.Wm~Xavier Bartlett.Wf~Spencer Johnson.Wf~Matthew Kuhnemann.Ws~Oli Patterson.Wm~Callum Vidler.Wm
BBL|PRS|Perth Scorchers|#f58220|Zak Crawley.Bs~Joel Curtis.K~Aneurin Donald.Bs~Mitchell Marsh.Bm~Ashton Turner.Bs~Cooper Connolly.As~Aaron Hardie.Af~Calvin Harrison.As~Will Malajczuk.As~Ashton Agar.Ws~Mahli Beardman.Wf~Brody Couch.Wm~Lance Morris.Wf~Joel Paris.Wf~Jhye Richardson.Wf
PSL|ISU|Islamabad United|#d71920|Devon Conway.Km~Andries Gous.K~Haider Ali.B~Mohammad Faiq.Bf~Mohsin Riaz.B~Sameer Minhas.Bs~Max Bryant.Bm~Shadab Khan.As~Dipendra Singh Airee.Am~Mark Chapman.As~Faheem Ashraf.Am~Chris Green.As~Imad Wasim.As~Nisar Ahmad.Am~Richard Gleeson.Wf~Hamza Sajjad.Wf~Mehran Mumtaz.Ws~Mohammad Hasnain.Wf~Salman Irshad.Wf~Salman Mirza.Wf~Sameen Gul.Wm~Shamar Joseph.Wf~Mohammad Wasim.Wf~Blessing Muzarabani.Wf
PSL|KRK|Karachi Kings|#0b5fd1|David Warner.Bs~Aqib Ilyas.Bs~Azam Khan.K~Haroon Arshad.B~Reeza Hendricks.Bs~Jason Roy.B~Saad Baig.K~Johnson Charles.K~Muhammad Waseem.Bm~Salman Agha.As~Moeen Ali.As~Khushdil Shah.As~Shahid Aziz.Am~Abbas Afridi.Wf~Hasan Ali.Wf~Ihsanullah.Wf~Mir Hamza.Wm~Mohammad Hamza.Wf~Rizwanullah.Wm~Adam Zampa.Ws~Khuzaima Tanveer.Wf
PSL|LHQ|Lahore Qalandars|#2e9b3f|Abdullah Shafique.Bs~Farhan Yousaf.B~Mohammad Basit Ali.B~Mohammad Naeem.B~Parvez Hossain Emon.K~Delano Potgieter.Bm~Shamyl Hussain.B~Shayan Jahangir.Bf~Michael Bracewell.As~Mohammad Imran.Am~Ali Shabbir.Wm~Mehran Mumtaz.Ws~Shahab Khan.Wm~Usama Mir.Ws
PSL|MLS|Multan Sultans|#00a86b|Ashton Turner.Bs~Awais Zafar.B~Josh Philippe.K~Delano Potgieter.Bm~Sahibzada Farhan.B~Shan Masood.Bf~Lachlan Shaw.B~Steven Smith.Bs~Jahanzaib Sultan.Bs~Arafat Minhas.As~Atizaz Habib Khan.As~Mohammad Imran.Am~Mohammad Nawaz.As~Muhammad Shahzad.Af~Saad Masood.As~Arshad Iqbal.Wf~Faisal Akram.Ws~Mohammad Wasim.Wf~Momin Qamar.Ws~Muhammad Ismail.Wm~Tabraiz Shamsi.Ws~Shehzad Gul.Wm~Peter Siddle.Wf~Ahmed Daniyal.Wf~Salman Mirza.Wf
PSL|PSZ|Peshawar Zalmi|#f2c200|Babar Azam.Bs~Abdul Samad.Bm~Farhan Yousaf.B~Iftikhar Ahmed.Bs~Kusal Mendis.Ks~Mohammad Basit Ali.B~Mohammad Haris.Ks~Tanzid Hasan.B~Mirza Baig.Bs~James Vince.Bm~Aamer Jamal.Af~Brian Bennett.As~Michael Bracewell.As~Aaron Hardie.Af~Khalid Usman.As~Abdul Subhan.Wf~Ali Raza.Wf~Kashif Ali.Wm~Khurram Shahzad.Wf~Mohammad Basit.Wm~Nahid Rana.Wf~Shahnawaz Dahani.Wf~Shoriful Islam.Wf~Sufyan Moqim.Ws~Tymal Mills.Wf
PSL|QTG|Quetta Gladiators|#6a3d9a|Saud Shakeel.Bs~Ahsan Ali.Bs~Bismillah Khan.K~Sam Harper.K~Hasan Nawaz.Bm~Bevon Jacobs.Bm~Jahanzaib Sultan.Bs~Khawaja Nafay.Ks~Ben McDermott.Km~Rilee Rossouw.Bs~Shamyl Hussain.B~Tom Curran.Af~Brett Hampton.Af~Jahandad Khan.Af~Kashif Bhatti.As~Arafat Minhas.As~Abrar Ahmed.Ws~Ahmed Daniyal.Wf~Alzarri Joseph.Wf~Khalil Ahmed.Wf~Saqib Khan.Wf~Usman Tariq.Ws~Wasim Akram.Wm~Faisal Akram.Ws~Spencer Johnson.Wf
SA20|DSG|Durban's Super Giants|#00a3e0|Aiden Markram.Bs~Marques Ackerman.Bs~David Bedingham.B~Jos Buttler.K~Devon Conway.Km~Tony de Zorzi.Bs~Heinrich Klaasen.Ks~Kane Williamson.Bs~Sam Curran.Af~Evan Jones.Af~Liam Livingstone.As~Sunil Narine.As~Andile Simelane.Af~Kyle Simmonds.As~Eathan Bosch.Wf~Gerald Coetzee.Wf~Daryn Dupavillon.Wf~Simon Harmer.Ws~Kwena Maphaka.Wf
SA20|JSK|Joburg Super Kings|#f2c200|Matthew de Villiers.Bm~Faf du Plessis.Bs~Leus du Plooy.Bs~Andries Gous.K~Rilee Rossouw.Bs~James Vince.Bm~Jarren Bacher.As~Donovan Ferreira.As~Dian Forrester.Af~Dayyaan Galiem.Af~Jason Holder.Af~Jamie Overton.Af~Kieron Pollard.Am~Jason Rowles.As~Prenelan Subrayen.As~Akeal Hosein.Ws~Duan Jansen.Wf~Blessing Muzarabani.Wf
SA20|MICT|MI Cape Town|#004ba0|Reeza Hendricks.Bs~Shimron Hetmyer.B~Nicholas Pooran.Ks~Ryan Rickelton.K~Daniel Smith.Km~Jason Smith.Bf~Rashid Khan.As~Corbin Bosch.Af~Lehan Botha.Am~Will Jacks.As~George Linde.As~Wiaan Mulder.Am~Tiaan van Vuuren.Af~Oliver Whitehead.Am~Trent Boult.Wf~Tristan Luus.Wf~Dane Piedt.Ws~Kagiso Rabada.Wf
SA20|PRL|Paarl Royals|#ea1a85|Rubin Hermann.K~Dan Lawrence.Bs~Keagan Lion-Cachet.K~David Miller.Bs~Delano Potgieter.Bm~Lhuan-dre Pretorius.K~Thomas Rew.K~Joe Root.Bs~Asa Tribe.Bs~Kyle Verreynne.Ks~Azmatullah Omarzai.Af~JJ Basson.Am~Sikandar Raza.As~Ottneil Baartman.Wf~Bjorn Fortuin.Ws~Nqobani Mokoena.Wf~Gudakesh Motie.Ws~Mujeeb Ur Rahman.Ws~Hardus Viljoen.Wf
SA20|PTC|Pretoria Capitals|#1d5fd6|Ackeem Auguste.Bs~Temba Bavuma.Bm~Dewald Brevis.Bs~Connor Esterhuizen.B~Wihan Lubbe.Bs~Sherfane Rutherford.Bf~Phil Salt.Ks~Rassie van der Dussen.Bs~Codi Yusuf.Am~Bryce Parsons.As~Keemo Paul.Af~Andre Russell.Af~Matthew Short.As~Keshav Maharaj.Ws~Bayanda Majola.Wm~Lungi Ngidi.Wf~Gideon Peters.Wf~Lizaad Williams.Wf~Josh Breed.Bs
SA20|SEC|Sunrisers Eastern Cape|#f26522|Tristan Stubbs.Ks~Matthew Breetzke.B~Quinton de Kock.K~Jordan Hermann.B~Mitchell Marsh.Bm~Mitchell Van Buuren.Bs~James Coles.As~Lewis Gregory.Af~Marco Jansen.Af~JP King.As~Patrick Kruger.Am~Senuran Muthusamy.As~Craig Overton.Af~Rishad Hossain.As~Nandre Burger.Wf~Christopher King.Wf~Adam Milne.Wf~Anrich Nortje.Wf~Lutho Sipamla.Wf
ILT20|ADKR|Abu Dhabi Knight Riders|#3a225d|Finn Allen.B~Andre Fletcher.Bf~Manan Ali.Bs~Colin Munro.Bf~Michael Pepper.K~Ravija Sandaruwan.Bs~Alishan Sharafu.Bm~Lorcan Tucker.K~Abdullah Tarakhail.Am~Moeen Ali.As~Amshi de Silva.Am~Gulbadin Naib.Af~Jason Holder.Af~Sunil Narine.As~Andre Russell.Af~Tahir Zaman.Af~Matthew Tromp.Af~Ajay Kumar.Wf~Arab Gul.Ws~Khalil Gurbaz.Ws~Muhammad Rohid.Wf~Jakeem Pollard.Wf~Qais Ahmad.Ws~Usman Tariq.Ws~Ibrar Ahmed.Bf
ILT20|DSV|Desert Vipers|#2e9b3f|Babar Azam.Bs~Bilal Tahir.B~Joe Clarke.B~Ethan D'Souza.Bs~Aneurin Donald.Bs~Fakhar Zaman.Bs~Andries Gous.K~Shimron Hetmyer.B~Dan Lawrence.Bs~Vriitya Aravind.K~Tom Curran.Af~Nangeyalia Khan.As~Nilansh Keswani.As~Shadab Khan.As~Abdollah Ahmadzai.Wf~Ishtiaq Ahmad.Wf~Mohammad Saleem.Wf~Mujeeb Ur Rahman.Ws~Sanjay Pahal.Wm~David Payne.Wf~Khuzaima Tanveer.Wf~Naseem Shah.Wf
ILT20|DUC|Dubai Capitals|#0b5fd1|Sam Billings.K~Darwish Rasooli.Bs~Faf du Plessis.Bs~Max Holden.Bs~Tom Moores.K~Rovman Powell.Bf~Phil Salt.Ks~Sediqullah Atal.Bs~Aayan Afzal Khan.As~Mark Adair.Af~Hassan Khan.As~Karim Janat.Am~Dasun Shanaka.Am~Marcus Stoinis.Am~Anudeep Chenthamara.Wf~Haider Ali.Ws~Muhammad Arfan.Wm~Mustafizur Rahman.Wf~Noor Ahmad.Ws~Matthew Potts.Wf~Usman Najeeb.Wm~Luke Wood.Wf~Muhammad Zuhaib.Ws
ILT20|GFG|Gulf Giants|#00a3e0|Alick Athanaze.Bs~Awais Ahmed.K~Ibrahim Zadran.Bf~Imran Mir.B~Sagar Kalyan.Bm~Heinrich Klaasen.Ks~Meet Bhavsar.B~David Miller.Bs~Rahmanullah Gurbaz.Km~Azmatullah Omarzai.Af~Curtis Campher.Af~Liam Livingstone.As~Shubham Ranjane.Am~David Wiese.Af~Dhruv Parashar.As~Haider Razzaq.Wf~Akeal Hosein.Ws~Imtiaz Khan.Wm~Alzarri Joseph.Wf~Matiullah Khan.Wf~Blessing Muzarabani.Wf~Jayden Seales.Wf~Tabraiz Shamsi.Ws~Wahidullah Zadran.Ws~Shamar Joseph.Wf
ILT20|MIE|MI Emirates|#004ba0|Ross Adair.Bs~Muhammad Waseem.Bm~Kusal Perera.K~Nicholas Pooran.Ks~Sherfane Rutherford.Bf~Jonny Bairstow.Km~Asa Tribe.Bs~Sanjay Krishnamurthi.As~Kyle Mayers.Am~Kieron Pollard.Am~Rashid Khan.As~Romario Shepherd.Af~Tajinder Singh.As~Jordan Thompson.Af~James Coles.As~Faridoon Dawoodzai.Wf~Fazalhaq Farooqi.Wf~AM Ghazanfar.Ws~Chris Jordan.Wf~Mohamed Shafeeq.Wm~Gudakesh Motie.Ws~Wasim Akram.Wm~Lizaad Williams.Wf~Zahoor Khan.Wf
ILT20|SHW|Sharjah Warriorz|#e6007e|Tom Banton.Ks~Kusal Mendis.Ks~Tim Seifert.K~Tanish Suri.K~James Vince.Bm~James Rew.K~Ali Naseer.Am~George Dockrell.As~George Linde.As~Brandon McMullen.Am~Mohammad Nabi.As~Craig Overton.Af~Sharafuddin Ashraf.As~Sikandar Raza.As~Paul Walter.Am~Richard Gleeson.Wf~Junaid Siddique.Wf~Adam Milne.Wf~Muhammad Saqib.Wm~Adil Rashid.Ws~Logan van Beek.Wf~Waqar Salamkheil.Ws
HUN|BPH|Birmingham Phoenix|#f26522|Joe Clarke.B~Sean Dickson.Bm~Laurie Evans.Bs~Will Smeed.Bs~Joe Weatherley.Bs~Donovan Ferreira.As~Ethan Brookes.Af~Scott Currie.Af~Matthew Montgomery.As~Mitchell Owen.Am~Rehan Ahmed.As~Jordan Thompson.Af~Jacob Bethell.As~Ben Dwarshuis.Wf~Tom Helm.Wf~Saqib Mahmood.Wf~Usman Tariq.Ws~Chris Wood.Wf~Mustafizur Rahman.Wf
HUN|LDS|London Spirit|#1d5fd6|Jonny Bairstow.Km~Dewald Brevis.Bs~Kiran Carlson.Bm~Joe Moores.K~Lhuan-dre Pretorius.K~James Rew.K~Adam Hose.Bf~Liam Livingstone.As~James Coles.As~Jamie Overton.Af~David Willey.Af~Mason Crane.Ws~Henry Crocombe.Wf~Matthew Fisher.Wf~Adam Milne.Wf~Andrew Tye.Wf~Adam Zampa.Ws~Tymal Mills.Wf
HUN|MSG|Manchester Super Giants|#c8102e|Jos Buttler.K~Leus du Plooy.Bs~Max Holden.Bs~Heinrich Klaasen.Ks~Tom Moores.K~Tawanda Muyeye.Bs~Tim Seifert.K~Aiden Markram.Bs~Michael Bracewell.As~Liam Dawson.As~James Sales.Af~Paul Walter.Am~Gus Atkinson.Wf~Sonny Baker.Wf~Adam Finch.Wf~Tom Hartley.Ws~Noor Ahmad.Ws~George Scrimshaw.Wf~Josh Tongue.Wf
HUN|SRL|Sunrisers Leeds|#f2c200|Zak Crawley.Bs~Charlie Allison.Bm~Harry Brook.Bm~Graham Clark.Bs~Dan Lawrence.Bs~Mitchell Marsh.Bm~Ryan Rickelton.K~Tom Alsop.K~Ed Barnard.Af~Brydon Carse.Af~James Fuller.Af~Benny Howell.Am~Tom Lawes.Af~Liam Patterson-White.As~Matthew Revis.Af~Abrar Ahmed.Ws~Nathan Ellis.Wf~Matthew Potts.Wf~Reece Topley.Wf
HUN|MIL|MI London|#004ba0|Josh Philippe.K~Nicholas Pooran.Ks~Ollie Pope.B~Jason Roy.B~Sherfane Rutherford.Bf~Ollie Sykes.Bm~James Vince.Bm~Sam Curran.Af~Tom Curran.Af~Will Jacks.As~Rashid Khan.As~Sikandar Raza.As~Trent Boult.Wf~Richard Gleeson.Wf~Eddie Jack.Wf~Sebastian Morgan.Wm~Callum Parkinson.Ws~Nathan Sowter.Ws~Olly Stone.Wf
HUN|STB|Southern Brave|#00a3e0|James Vince.Bm~Toby Albert.B~Finn Allen.B~Hilton Cartwright.Bm~Leus du Plooy.Bs~Laurie Evans.Bs~Jason Roy.B~Faf du Plessis.Bs~Michael Bracewell.As~James Coles.As~Craig Overton.Af~Jordan Thompson.Af~Jofra Archer.Wf~Danny Briggs.Ws~Chris Jordan.Wf~Tymal Mills.Wf~Reece Topley.Wf
HUN|TRR|Trent Rockets|#2e9b3f|Sam Billings.K~Finn Allen.B~Tim David.Bs~Aneurin Donald.Bs~Ben Duckett.Bs~Louis Kimber.Bs~Ben Mayes.Bm~Tom Banton.Ks~Lewis Gregory.Af~Calvin Harrison.As~Dan Mousley.As~Craig Overton.Af~Ben Raine.Af~Mitchell Santner.As~Danny Briggs.Ws~Matt Henry.Wf~Matt Milnes.Wf~Mohammad Amir.Wf~Ben Sanderson.Wf~Brad Currie.Wm~David Payne.Wf
HUN|WLF|Welsh Fire|#d71920|Phil Salt.Ks~Jordan Cox.K~Tom Kohler-Cadmore.Ks~Joe Root.Bs~Asa Tribe.Bs~Tom Aspinwall.Af~Jordan Clark.Af~Marco Jansen.Af~Ben Kellaway.As~Rachin Ravindra.As~Matthew Short.As~Chris Woakes.Af~Jafer Chohan.Ws~Sam Cook.Wf~Lockie Ferguson.Wf~Dillon Pennington.Wf`;
  const CLUBS = `COLT|Colts Cricket Club|#c8102e|Sangeeth Cooray~Sukitha Manoj †~Dinesh Chandimal~Dhananjaya Lakshan (c)~Angelo Mathews~Sanoj Darshika~Muditha Lakshan~Sahan Mihira~Udith Madushan~Akila Dananjaya~Hirusha Dewmika
NSWC|Nugegoda Sports & Welfare Club|#1d5fd6|Pulindu Perera~Lohan de Zoysa~Akram Muthalib †~Kevin Perera~Sammu Ashan~Anuk Fernando~Rahul Gunasekara (c)~Suminda Lakshan~Kavishka Anjula~Nimesh Vimukthi~Abdul Hakam
MOORS|Moors Sports Club|#2e9b3f|Sithara Gimhan~Janishka Perera~Sadeera Samarawickrama~Sohan de Livera †~Pasindu Sooriyabandara (c)~Ramesh Mendis~Shehan Fernando~Milan Rathnayaka~Santhush Gunatilake~Shiran Fernando~Duvindu Tillakaratne
PSC|Panadura Sports Club|#f26522|Oshada Fernando~Vishva Chathuranga~Thaveesha Abhishek~Shalith Fernando~Raveen Yasas~Dushan Vimukthi (c)~Pathum Kumara †~Inuka Karannagoda~Yashan Avishka~Asanka Manoj~Vishwa Lahiru
KYCC|Kurunegala Youth Cricket Club|#6a3d9a|Gayan Maneeshan (c)~Abisheak Liyanaarachchi~Dunith Jayatunga~Gayana Weerasinghe~Manoj Sarathchandra †~Chamod Sandaru~Chamikara Edirisinghe~Naveen Fernando~Dinushka Malan~Kasun Ekanayake~Sameera Sadamal
NCC|Nondescripts Cricket Club|#0b3d91|Niroshan Dickwella †~Gaviru Senhas~Kamil Mishara~Ahan Wickramasinghe (c)~Sahan Arachchige~Kavin Bandara~Chamika Karunaratne~Kavindu Pathiratne~Shakthi Udara~Murvin Abinash~Ranuka Malaviarachchi
BRC|Burgher Recreation Club|#7b0828|Hashan Dumindu (c)~Mohamed Shiraz~Saminda Fernando †~Heshan Dhanushka Fernando~Raminda Wijesooriya~Promod Maduwantha~Risith Upamal~Yasiru Rodrigo~Nishan Peiris~Chanuka Dilshan~Movin Subasingha
POL|Police Sports Club|#1a1a6e|Dhanuja Induwara~Nadeera Balasooriya~Dulash Udayanga~Dushan Hemantha~Navindu Vithanage †~Priyamal Perera~Nipun Premaratne~Himesh Ramanayake~Nalin Priyadarshana (c)~Praveen Jayawickrama~Charuka Pramod
SSC|Sinhalese Sports Club|#d4a000|Shevon Daniel~Ron Chandraguptha~Nuwanidu Fernando (c)~Charith Asalanka~Ranuda Somarathne~Vishad Randika †~Dasun Shanaka~Dunith Wellalage~Malsha Fernando~Mihiranga Silva~Akmal Fazly
BSC|Badureliya Sports Club|#169b62|Ramesh Nimantha~Hirun Kapurubandara~Roshan Wijenayake~Dilshan de Soysa~Adeesha Thilanchana~Milinda Siriwardana~Vinura Dulsara †~Ayana Siriwardhana~Chanaka Ruwansiri~Sithum Disanayaka~Malinda Pushpakumara (c)
BLOOM|Bloomfield Cricket & Athletic Club|#0b5fd1|Asitha Wanninayake~Ravindu Rasantha~Mineth Premaratne~Kasun Abeyrathne~Nipun Karunanayake~Lahiru Madushanka (c)~Shanikya Deshapriya †~Tharinda Nirmal~Nisala Abeyrathne~Sahan Nanayakkara~Tony Greig
CCC|Colombo Cricket Club|#00a3e0|Dhananjaya de Silva (c)~Sahan Kosala~Lasith Croospulle~Nishan Madushka~Ashen Bandara~Dulnith Sigera~Anjala Bandara †~Vishwa Fernando~Dilum Sudeera~Ashian Daniel~Duvindu Ranatunga
TU|Tamil Union Cricket & Athletic Club|#7b0828|Sithara Hapuhinna~Thanuka Dabare~Navod Paranavithana~Minod Bhanuka † (c)~Sachira Weliwatta~Vihas Thewmika~Thevindu Senarathne~Lasith Embuldeniya~Dumindu Sewmina~Sithuka Gunawardana~Uchitha Nethara`;
  const LEAGUES = { IPL: 'Indian Premier League', BBL: 'Big Bash League', PSL: 'Pakistan Super League', SA20: 'SA20', ILT20: 'ILT20 (UAE)', HUN: 'The Hundred (men)' };
  /* hand-set ratings for well known women players: [bat, bowl] */
  const STARS = {
    'Smriti Mandhana': [88, 0], 'Alyssa Healy': [86, 0], 'Beth Mooney': [86, 0], 'Laura Wolvaardt': [86, 0], 'Nat Sciver-Brunt': [86, 72], 'Ellyse Perry': [80, 80],
    'Marizanne Kapp': [78, 84], 'Ashleigh Gardner': [76, 80], 'Harmanpreet Kaur': [80, 45], 'Deepti Sharma': [74, 82], 'Hayley Matthews': [80, 80], 'Sophie Ecclestone': [20, 88],
    'Megan Schutt': [20, 84], 'Renuka Singh': [18, 82], 'Heather Knight': [78, 0], 'Chamari Athapaththu': [82, 60], 'Jemimah Rodrigues': [76, 0], 'Shafali Verma': [80, 40],
    'Richa Ghosh': [76, 0], 'Phoebe Litchfield': [80, 0], 'Amy Jones': [78, 0], 'Tammy Beaumont': [78, 0], 'Melie Kerr': [76, 82], 'Deandra Dottin': [76, 70], 'Stafanie Taylor': [72, 66],
    'Nigar Sultana': [70, 0], 'Fatima Sana': [62, 76], 'Sidra Amin': [70, 0], 'Alana King': [15, 82], 'Annabel Sutherland': [76, 72], 'Tahlia McGrath': [74, 70], 'Georgia Voll': [76, 0],
    'Kim Garth': [62, 76], 'Lauren Bell': [15, 80], 'Issy Wong': [15, 80], 'Charlie Dean': [55, 78], 'Smriti': [0, 0], 'Yastika Bhatia': [70, 0], 'Pratika Rawal': [72, 0], 'Sune Luus': [66, 66],
    'Georgia Wareham': [40, 78], 'Darcie Brown': [20, 78], 'Amelia Kerr': [76, 82], 'Sophia Dunkley': [72, 0], 'Alice Capsey': [70, 62], 'Danni Wyatt-Hodge': [74, 0], 'Kranti Gaud': [20, 76], 'Shree Charani': [15, 76]
  };
  /* known Sri Lankan club players: [role, bat, bowl, type] */
  const CLUB_STARS = { 'Angelo Mathews': ['AR', 70, 58, 'm'], 'Niroshan Dickwella': ['WK', 68, 0, ''], 'Ramesh Mendis': ['AR', 58, 68, 's'], 'Lasith Embuldeniya': ['BWL', 20, 70, 's'], 'Vishwa Fernando': ['BWL', 20, 68, 'f'], 'Sadeera Samarawickrama': ['BAT', 66, 0, ''], 'Duvindu Tillakaratne': ['BWL', 18, 66, 's'], 'Dilshan Madushanka': ['BWL', 12, 74, 'f'], 'Pulindu Perera': ['BAT', 60, 0, ''], 'Lahiru Madushanka': ['BWL', 18, 62, 'f'] };
  const WFRANCHISE = `WPL|MI|Mumbai Indians Women|#1b6fc4|Sanika Chalke.Bs~Disha Kasat.Bm~Rahila Firdous.K~Harmanpreet Kaur.As~Akshita Bhagat.Am~Amanjot Kaur.Am~Melie Kerr.As~Hayley Matthews.As~Sajeevan Sajana.As~Nat Sciver-Brunt.Am~Shweta Sehrawat.As~Nicola Carey.Wm~Sanskriti Gupta.Ws~Shabnim Ismail.Wm~Tara Norris.Wm~Vaishnavi Sharma.Ws
WPL|DC|Delhi Capitals Women|#1d5fd6|Jemimah Rodrigues.Bs~Deeya Yadav.Bs~Madiwala Mamatha.K~Kiran Navgire.B~Niki Prasad.Bs~Laura Wolvaardt.B~Lucy Hamilton.Af~Chinelle Henry.Am~Marizanne Kapp.Am~Uma Kashvi.As~Shafali Verma.As~Annabel Sutherland.Am~Kirstie Gordon.Ws~Minnu Mani.Ws~Nandani Sharma.Wm~Shree Charani.Ws
WPL|GG|Gujarat Giants Women|#e0791a|Yastika Bhatia.K~Bharti Fulmali.Bm~Gunalan Kamalini.Ks~Beth Mooney.K~Ashleigh Gardner.As~Kanika Ahuja.As~Sophie Devine.Am~Kim Garth.Am~Orla Prendergast.Am~Samaira Raghav.As~Anushka Sharma.As~Georgia Wareham.As~Kashvee Gautam.Wm~Rajeshwari Gayakwad.Ws~Happy Kumari.Wm~Jintimani Kalita.Wm~Tanuja Kanwar.Ws~Renuka Singh.Wm
WPL|RCB|Royal Challengers Bengaluru Women|#d4202a|Smriti Mandhana.Bm~Richa Ghosh.Km~Tejal Hasabnis.Bs~Kumar Prathyoosha.Km~Georgia Voll.Bs~Dinesh Vrinda.Bs~Nadine de Klerk.Am~Jess Jonassen.As~Shreyanka Patil.As~Ellyse Perry.Am~Sayali Satghare.Am~Chloe Tryon.As~Lauren Bell.Wm~Prema Rawat.Ws~Arundhati Reddy.Wm~Pooja Vastrakar.Wm~Radha Yadav.Ws
WPL|UPW|UP Warriorz Women|#7c3aed|Meg Lanning.Bm~Harleen Deol.Bs~Shipra Giri.Ks~Phoebe Litchfield.Bs~Pratika Rawal.Bs~Simran Shaikh.Bs~Sushma Verma.K~Kathryn Bryce.Am~Grace Harris.As~Sophie Molineux.As~Shikha Pandey.Am~Sneh Rana.As~Deepti Sharma.As~Asha Sobhana.As~Sophie Ecclestone.Ws~Kranti Gaud.Wm~Sahana Pawar.Ws
WBBL|ADS|Adelaide Strikers Women|#0ea5e9|Maia Bouchier.Bm~Emma de Broughe.Bm~Bridget Patterson.Bf~Laura Wolvaardt.B~Ellie Johnston.As~Eleanor Larosa.Am~Tahlia McGrath.Am~Ella Wilson.Am~Darcie Brown.Wf~Maggie Clark.Wm~Anesu Mushangwe.Ws~Madeline Penna.Ws~Megan Schutt.Wm~Amanda-Jade Wellington.Ws
WBBL|BRH|Brisbane Heat Women|#e11d48|Yastika Bhatia.K~Lucinda Bourke.Bm~Annie O'Neil.Bs~Georgia Redmayne.K~Mikayla Wrigley.Km~Sianna Ginger.Am~Sarah Glenn.As~Lucy Hamilton.Af~Grace Harris.As~Charli Knott.As~Orla Prendergast.Am~Lily Bassingthwaighte.Wm~Bonnie Berry.Wm~Ayaka Kato-Stafford.Ws~Grace Parsons.Ws~Catherine White.Wm
WBBL|HOH|Hobart Hurricanes Women|#6d28d9|Maddy Green.Bs~Lizelle Lee.Bm~Kate Pelle.Km~Chamari Athapaththu.As~Heather Graham.Am~Ella Hayward.As~Chinelle Henry.Am~Ruth Johnston.As~Hayley Silver-Holmes.Am~Amy Smith.As~Rachel Trenaman.As~Nicola Carey.Wm~Lauren Smith.Ws~Linsey Smith.Ws~Molly Strano.Ws
WBBL|MLR|Melbourne Renegades Women|#dc2626|Nicole Faltum.K~Olivia Porter.Bm~Sophie Reid.K~Courtney Webb.Bs~Annie Wikman.Bm~Deandra Dottin.Am~Tess Flintoff.Am~Milly Illingworth.Af~Hayley Matthews.As~Sophie Molineux.As~Chloe Tryon.As~Georgia Wareham.As~Sara Kennedy.W~Tayla Vlaeminck.Wf
WBBL|MLS|Melbourne Stars Women|#16a34a|Amy Jones.K~Meg Lanning.Bm~Zoe Samuel.Bm~Sophie Day.As~Charlie Dean.As~Kim Garth.Am~Dani Gibson.Am~Carly Leeson.Am~Rhys McKenna.Am~Naomi Stalenberg.Am~Maisy Gibson.Ws~Georgia Prestwidge.Wm
WBBL|PRS|Perth Scorchers Women|#f97316|Mikayla Hinkley.Bm~Katie Mack.Bs~Ines Mckeon.B~Chloe Piparo.Bs~Chloe Ainsworth.Af~Sophie Devine.Am~Amy Edgar.Am~Fatima Sana.Am~Freya Kemp.Am~Alana King.As~Taneale Peschel.Am~Ruby Strange.Am~Ebony Hoskin.Wm~Lilly Mills.Ws
WBBL|SYS|Sydney Sixers Women|#ec4899|Sophia Dunkley.Bs~Elsa Hunter.Bs~Grace Lyons.K~Caoimhe Bray.Am~Erin Burns.As~Alice Capsey.As~Ashleigh Gardner.As~Melie Kerr.As~Ellyse Perry.Am~Maitlan Brown.Wm~Lauren Cheatle.Wm~Sarah Coyte.Wm~Frankie Nicklin.Ws~Courtney Grace Sippel.Wm
WBBL|SYT|Sydney Thunder Women|#84cc16|Sam Bates.K~Laura Harris.Bs~Heather Knight.Bs~Anika Learoyd.Bs~Phoebe Litchfield.Bs~Claire Moore.B~Georgia Voll.Bs~Tahlia Wilson.Km~Jemma Barsby.As~Nadine de Klerk.Am~Lucy Finn.Am~Nicola Hancock.Am~Hasrat Gill.As~Lauren Bell.Wm~Hannah Darlington.Wm
HUNW|BPH|Birmingham Phoenix Women|#e8590c|Meg Austin.Bs~Tammy Beaumont.B~Davina Perrin.Bs~Jemima Spence.K~Ellyse Perry.Am~Alice Capsey.As~Fatima Sana.Am~Alana King.As~Emma Lamb.As~Kayla Reyneke.As~Phoebe Brett.Ws~Lauren Filer.Wf~Eva Gray.Wm~Linsey Smith.Ws~Mary Taylor.Wm
HUNW|LNS|London Spirit Women|#1e40af|Amy Jones.K~Sterre Kalis.Bm~Marie Kelly.Bm~Seren Smale.K~Charlie Dean.As~Nadine de Klerk.Am~Deandra Dottin.Am~Mahika Gaur.Am~Grace Harris.As~Lucy Higham.As~Marizanne Kapp.Am~Charis Pavely.As~Olivia Barnes.Ws~Katie George.Wm~Josie Groves.Ws~Trudy Johnson.Wm~Hannah Rainey.Wm~Phoebe Turner.Wm
HUNW|MSG|Manchester Super Giants Women|#9f1239|Meg Lanning.Bm~Richa Ghosh.Km~Smriti Mandhana.Bm~Mia Rogers.K~Grace Scrivens.Bs~Kathryn Bryce.Am~Joanne Gardner.As~Ryana MacDonald-Gay.Am~Paige Scholfield.Am~Mady Villiers.As~Natasha Wraith.A~Grace Ballinger.Wm~Maitlan Brown.Wm~Sophie Ecclestone.Ws~Beth Langston.Wm~Bex Tyson.Ws
HUNW|MIL|MI London Women|#0b3d91|Kira Chathli.K~Eleanor Threlkeld.K~Hollie Armitage.As~Ella Claridge.Am~Alice Davidson-Richards.Am~Chinelle Henry.Am~Melie Kerr.As~Hayley Matthews.As~Alice Monaghan.Am~Nicola Carey.Wm~Kate Coppack.Wm~Kirstie Gordon.Ws~Danielle Gregory.Ws~Kalea Moore.Ws~Tara Norris.Wm~Alexa Stonehouse.Wm
HUNW|SOB|Southern Brave Women|#0ea5a4|Maia Bouchier.Bm~Phoebe Franklin.Bm~Lizelle Lee.Bm~Bex Odgers.K~Laura Wolvaardt.B~Sophie Molineux.As~Naomi Dattani.Am~Katherine Fraser.As~Sarah Glenn.As~Jodi Grewcock.As~Charli Knott.As~Ellie Anderson.Wm~Lauren Bell.Wm~Tilly Corteen-Coleman.Ws~Daisy Gibb.Wm~Issy Wong.Wm
HUNW|SUL|Sunrisers Leeds Women|#f59e0b|Katie Jones.K~Phoebe Litchfield.Bs~Emily Windsor.Bm~Lauren Winfield-Hill.B~Dani Gibson.Am~Darcey Carter.As~Jess Jonassen.As~Deepti Sharma.As~Bryony Smith.As~Annabel Sutherland.Am~Hannah Baker.Ws~Claudie Cooper.Ws~Kate Cross.Wm~Cassidy McCarthy.Wm~Chloe Skelton.Ws
HUNW|TRR|Trent Rockets Women|#7c2d12|Sophia Dunkley.Bs~Bess Heath.K~Emma Jones.Bm~Ailsa Lister.K~Beth Mooney.K~Ashleigh Gardner.As~Georgia Adams.As~Georgia Elwiss.Am~Kim Garth.Am~Eve Jones.Am~Nat Sciver-Brunt.Am~Amu Surenkumar.Am~Samantha Bates.Ws~Katie Levick.Ws~Sophie Munro.Wm~Charley Phillips.Wm~Grace Johnson.Wm
HUNW|WEF|Welsh Fire Women|#b91c1c|Sarah Bryce.K~Ella McCaughan.Bs~Rhianna Southby.K~Georgia Voll.Bs~Georgia Wareham.As~Heather Graham.Am~Niamh Holland.Am~Freya Kemp.Am~Orla Prendergast.Am~Sophia Smale.As~Em Arlott.Wm~Georgia Davis.Ws~Fi Morris.Ws~Grace Potts.Wm~Grace Thompson.Ws`;
  const WLEAGUES = { WPL: "Women's Premier League", WBBL: "Women's Big Bash League", HUNW: 'The Hundred (women)' };
  const LEFT_BATTERS = 'Sanika Chalke,Nicola Carey,Sanskriti Gupta,Shabnim Ismail,Tara Norris,Vaishnavi Sharma,Lucy Hamilton,Minnu Mani,Shree Charani,Yastika Bhatia,Gunalan Kamalini,Beth Mooney,Kanika Ahuja,Jintimani Kalita,Tanuja Kanwar,Smriti Mandhana,Jess Jonassen,Phoebe Litchfield,Sophie Molineux,Deepti Sharma,Eleanor Larosa,Maggie Clark,Lucinda Bourke,Georgia Redmayne,Chamari Athapaththu,Linsey Smith,Sophie Reid,Sophie Day,Maisy Gibson,Freya Kemp,Lauren Cheatle,Courtney Grace Sippel,Sam Bates,Jemma Barsby,Hasrat Gill,Charis Pavely,Grace Scrivens,Grace Ballinger,Bex Tyson,Naomi Dattani,Jodi Grewcock,Tilly Corteen-Coleman,Eve Jones'.split(',');
  const norm = s => s.toLowerCase().replace(/[^a-z]/g, '');
  const hash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
  const jit = (s, r) => (hash(s) % (r * 2 + 1)) - r;
  const ROLE = { K: 'WK', B: 'BAT', A: 'AR', W: 'BWL' };
  /* defaults from the role letter + bowling type; base = typical level of the competition */
  function defaults(name, rt, base, nfmt) {
    const role = ROLE[rt[0]], t = rt.slice(1), j = jit(name, 5), bump = Math.min(4, (nfmt || 1) - 1) * 2;
    if (role === 'BAT') return { role, bat: base + j + bump, bowl: t ? 24 : 0, type: t };
    if (role === 'WK') return { role, bat: base - 1 + j + bump, bowl: 0, type: '' };
    if (role === 'AR') return { role, bat: base - 6 + j + bump, bowl: base + 2 + jit(name + 'b', 5) + bump, type: t || 'm' };
    return { role: 'BWL', bat: 14 + Math.abs(j), bowl: base + 4 + jit(name + 'b', 5) + bump, type: t || 'f' };
  }
  const parsePlayers = s => s.split('~').map(x => { const p = x.split('.'); const fm = p.length > 2 ? p.pop() : ''; const rt = p.pop(); return { name: p.join('.'), rt, nfmt: Math.max(1, fm.length) }; });

  /* REAL depth squads read from ESPNcricinfo (Cricinfo is the source; ratings are game ratings). Key = generated team id; value = { src, w: women?, p: 'Name.RoleType~...' }.
     Where a name is already in the senior pool the same player is reused (same ratings and stats). Everything not listed here is still generated. */
  const REAL_DEPTH = {
    W_INDW_A: { src: 'Cricinfo, India A Women squad for the England A Women tour (26 Nov 2026)', women: true,
      p: 'Dinesh Vrinda.Bs~Sanika Chalke.Bs~Shipra Giri.Ks~Gunalan Kamalini.Ks~Niki Prasad.Bs~Tanisha Singh.Bs~Akshita Bhagat.Af~Amanjot Kaur.Am~Shreyanka Patil.As~Anushka Sharma.As~Minnu Mani.Ws~Kashvee Gautam.Wm~Prema Rawat.Ws~Saima Thakor.Wf~Vaishnavi Sharma.Ws' }
  };
  function buildAll() {
    const nations = D.build(), teams = [];
    const byName = {};
    Object.values(nations).forEach(n => {
      teams.push({ id: n.id, name: n.name, color: n.color, cat: 'MEN', group: n.assoc ? 'Associate nations (ODI & T20 only)' : 'International', assoc: !!n.assoc, players: n.players });
      n.players.forEach(p => { byName[norm(p.name)] = p; });
    });
    /* Sri Lanka: rated a little higher so the side sits mid-table rather than near the bottom */
    const FLATTEN = 0.55, ASSOC_PULL = 0.7;   // associates (NED, SCO, USA...) move 70% of the way to the Test-nation average, so they are clear underdogs but can still win
    const boost = { SL: [2, 3], RSA: [2, 2], NZL: [1, 1], PAK: [1, 1] };
    teams.forEach(t => { const b = boost[t.id]; if (b && t.cat === 'MEN') t.players.forEach(p => { p.bat = Math.min(92, p.bat + (p.bat >= 15 ? b[0] : 0)); p.bowl = Math.min(92, p.bowl + (p.bowl >= 25 ? b[1] : 0)); }); });
    // death-over specialists: the captain saves them for the last overs (and uses one or two early overs at most)
    const DEATH = new Set(['Nuwan Thushara', 'Eshan Malinga', 'Matheesha Pathirana', 'Jasprit Bumrah', 'Arshdeep Singh', 'Mustafizur Rahman', 'Haris Rauf']);
    teams.forEach(t => t.players.forEach(p => { if (DEATH.has(p.name)) p.death = true; }));
    // flatten the table: pull every national side towards the average strength of its category so any team can beat any team
    ['MEN', 'WOMEN'].forEach(cat => {
      const ts = teams.filter(t => t.cat === cat && !t.assoc);   // associate nations are pulled only part-way (below)
      const str = t => { const v = t.players.map(p => p.role === 'BWL' ? p.bowl : p.role === 'AR' ? (p.bat + p.bowl) / 2 + 8 : p.bat).sort((x, y) => y - x).slice(0, 11); return v.reduce((x, y) => x + y, 0) / v.length; };
      const m = ts.reduce((x, t) => x + str(t), 0) / (ts.length || 1);
      ts.concat(teams.filter(t => t.cat === cat && t.assoc)).forEach(t => { const d = Math.round((m - str(t)) * (t.assoc ? ASSOC_PULL : FLATTEN)); if (d) t.players.forEach(p => { if (p.bat >= 15) p.bat = Math.max(15, Math.min(92, p.bat + d)); if (p.bowl >= 25) p.bowl = Math.max(25, Math.min(92, p.bowl + d)); }); });
    });
    const alias = { stevensmith: 'stevesmith', shaheenshahafridi: 'shaheenafridi', sufyanmoqim: 'sufiyanmuqeem', nangeyaliakhan: 'nangeyaliakharote', amghazanfar: 'allahghazanfar', kusalperera: 'kusalperera' };
    const find = nm => byName[alias[norm(nm)] || norm(nm)];
    const shared = {};   // franchise / club players that are not in the men's international pool
    function sharedPlayer(prefix, name, rt, base, nfmt, nation) {
      const k = prefix + norm(name);
      if (!shared[k]) { const d = defaults(name, rt, base, nfmt); shared[k] = { id: k, name, nation, role: d.role, bat: Math.max(8, Math.min(92, Math.round(d.bat))), bowl: Math.max(0, Math.min(92, Math.round(d.bowl))), type: d.type }; }
      return shared[k];
    }
    // women's internationals
    WOMEN.split('\n').forEach(line => {
      const [code, name, pl] = line.split('|');
      const players = parsePlayers(pl).map(q => {
        const p = sharedPlayer('W_', q.name, q.rt, 60, q.nfmt, code);
        if (STARS[q.name] && !p._star) { p.bat = STARS[q.name][0]; p.bowl = STARS[q.name][1]; p._star = true; if (p.bowl >= 45 && !p.type) p.type = 'm'; if (p.bat >= 70 && p.bowl >= 60) p.role = 'AR'; }
        return p;
      });
      teams.push({ id: 'W_' + code, name, color: '#c026d3', cat: 'WOMEN', group: "Women's international", women: true, players });
    });
    // franchise leagues
    FRANCHISE.split('\n').forEach(line => {
      const [lg, code, name, color, pl] = line.split('|');
      const players = parsePlayers(pl).map(q => { const f = find(q.name); if (f) { if (q.rt[0] === 'K') f.keeper = true; return f; } return sharedPlayer('F_', q.name, q.rt, 64, 1, lg); });
      teams.push({ id: lg + '_' + code, name, color, cat: 'FRANCHISE', group: LEAGUES[lg], league: lg, players });
    });
    // women's franchise leagues (same player pool as women's internationals, so ratings carry over)
    WFRANCHISE.split('\n').forEach(line => {
      const [lg, code, name, color, pl] = line.split('|');
      const players = parsePlayers(pl).map(q => {
        const p = sharedPlayer('W_', q.name, q.rt, 60, 1, lg);
        if (STARS[q.name] && !p._star) { p.bat = STARS[q.name][0]; p.bowl = STARS[q.name][1]; p._star = true; if (p.bowl >= 45 && !p.type) p.type = 'm'; if (p.bat >= 70 && p.bowl >= 60) p.role = 'AR'; }
        if (q.rt[0] === 'K') p.keeper = true;
        return p;
      });
      teams.push({ id: lg + '_' + code, name, color, cat: 'WFRANCHISE', group: WLEAGUES[lg], league: lg, women: true, players });
    });
    // Sri Lankan clubs: XI from the latest match, listed in batting order († = keeper, (c) = captain)
    CLUBS.split('\n').forEach(line => {
      const [code, name, color, pl] = line.split('|');
      const players = pl.split('~').map((raw, i) => {
        const wk = raw.indexOf('†') >= 0, nm = raw.replace(/†|\(c\)/g, '').trim(), known = find(nm);
        if (known) return known;
        const id = 'C_' + norm(nm);
        if (shared[id]) return shared[id];
        const pos = i;                                   // 0..10 batting position
        if (CLUB_STARS[nm]) { const c = CLUB_STARS[nm]; return (shared[id] = { id, name: nm, nation: code, role: wk ? 'WK' : c[0], bat: c[1], bowl: c[2], type: c[3] }); }
        let role, bat, bowl, type;
        if (pos <= 5) { role = wk ? 'WK' : 'BAT'; bat = 58 - pos * 1.5 + jit(nm, 3); bowl = pos === 5 ? 46 : 0; type = pos === 5 ? 'm' : ''; }
        else if (pos === 6) { role = wk ? 'WK' : 'AR'; bat = 52 + jit(nm, 3); bowl = wk ? 0 : 54; type = wk ? '' : 'm'; }
        else { role = 'BWL'; bat = 28 - (pos - 7) * 3; bowl = 58 + jit(nm, 4); type = pos % 2 ? 's' : 'f'; }
        if (wk) { role = 'WK'; if (pos > 5) bat = 50; bowl = 0; type = ''; }
        return (shared[id] = { id, name: nm, nation: code, role, bat: Math.round(bat), bowl: Math.round(bowl), type });
      });
      teams.push({ id: 'CL_' + code, name, color, cat: 'CLUB', group: 'Sri Lankan Major League clubs', players });
    });
    // every XI needs a keeper: a squad without one nominates its best non-bowler (keeper flag, role unchanged)
    teams.forEach(t => {
      t.players.forEach(p => { if (p.role === 'WK') p.keeper = true; });
      if (!t.players.some(p => p.keeper)) {
        const k = t.players.filter(p => p.role !== 'BWL').sort((a, b) => b.bat - a.bat)[0] || t.players[0];
        if (k) k.keeper = true;
      }
    });
    teams.forEach(t => t.players.forEach(p => { if (p._keepSeen) p.keeper = true; }));
    /* depth pools: every national side gets an 'A' team (domestic first-class / club level) and an Under-19 team. There is no live data feed for these,
       so the players are GENERATED (made-up names in the style of each country, ratings a step below the senior side). They also act as a player pool the
       manager can pick a squad from. */
    const NM = {
      asia: ['Arjun Kavin Rohan Dev Ishan Nikhil Sameer Tarun Vikram Yash Aman Harsh Kabir Ravi Imran Bilal Hamza Zain Farhan Asad Dilshan Kasun Lahiru Chamika Sachith Nuwan Rashid Naveed Tanvir'.split(' '), 'Perera Silva Fernando Kumar Sharma Patel Singh Reddy Khan Ahmed Hussain Malik Sheikh Rahman Hasan Karim Jayasuriya Bandara Gunawardena Rajapaksa Mendis Nair Iyer Joshi Verma Qureshi Chaudhry Siddiqui Mirza Ali Shah'.split(' ')],
      anglo: ['Jack Tom Liam Noah Ethan Oliver Harry Charlie Callum Connor Ryan Mitchell Cameron Jordan Blake Hayden Flynn Archie Oscar Max Lachlan Riley Dylan Josh Ben Sam Luke Finn Kyle Reece'.split(' '), 'Smith Jones Taylor Brown Wilson Walker Hughes Evans Murphy Kelly Campbell Stewart Morgan Cooper Bailey Clarke Fraser Mackenzie Reid Hunter Barnes Fisher Watson Spencer Harvey Porter Webb Hall Ellis Grant'.split(' ')],
      africa: ['Thabo Sipho Tendai Blessing Takudzwa Kagiso Lungi Themba Pieter Johan Ruan Keegan Wayne Tinashe Kudzai Brian Tawanda Luke Dean Jaco Gerrit Hendrik Neil Simon Tshepo Sibusiso Lwazi Anele Kyle Bradley'.split(' '), 'Nkosi Dlamini Moyo Ncube Sibanda Mthembu Khumalo Naidoo Pillay van_der_Merwe Botha Steyn du_Plessis Pretorius Kruger Venter Marais Coetzee Jacobs Mhlanga Chigumba Mutasa Zulu Mokoena Maseko Radebe Ndlovu Hlongwane Meyer'.split(' ')],
      carib: ['Kemar Jason Andre Shai Roston Devon Nicholas Kyle Alzarri Obed Jomel Keacy Shamar Rovman Brandon Akeal Odean Romario Jayden Tevin Kavem Gudakesh Rahkeem Amir Keon Raymon Joshua Terrance Dominic Anderson'.split(' '), 'Brathwaite Holder Hope Pooran Powell Joseph Walsh Charles King Thomas Smith Cornwall Mayers Motie Seales Shepherd Greaves Lewis Edwards Bonner Pierre Forde Cottrell Permaul Chase Hinds Roach Williams Campbell Hetmyer Allen'.split(' ')],
      euro: ['Daan Sven Lars Bram Joris Niels Pieter Ruben Teun Mees Finn Jesse Thijs Ties Stijn Max Milan Luca Marco Matteo Jonas Felix Lukas Tobias Anders Erik Mikael Tomas Jakob Oskar'.split(' '), 'de_Jong Bakker Visser Smit Meijer Mulder Bos Vos Peters Hendriks Dekker Brouwer Dijkstra Kuipers Jansen van_Dijk van_Leeuwen Keller Moser Brandt Weber Fischer Rossi Bianchi Conti Larsen Berg Lund Novak Horvat'.split(' ')]
    };
    const WF = {
      asia: 'Ayesha Fatima Sana Nida Aminah Tuba Iram Sidra Kavya Meera Priya Anjali Pooja Divya Nisha Shreya Harini Chamari Anushka Imesha Hasini Nilakshika Sumaiya Rubya Nahida Sharmin Maliha Ritu Rabeya'.split(' '),
      anglo: 'Emily Chloe Sophie Grace Lucy Ella Mia Amelia Isla Ruby Zara Hannah Lily Phoebe Jessica Abbey Tahlia Georgia Maddie Charlotte Eliza Annabel Freya Holly Imogen Poppy Georgie Bella Skye Tess'.split(' '),
      africa: 'Thandi Naledi Lerato Palesa Ayanda Zinhle Nomsa Chiedza Rudo Tapiwa Tsholo Lindiwe Karabo Aphiwe Sinazo Refilwe Mpho Anele Busisiwe Zanele Anneke Marizanne Tazmin Chloe Nadine Laura Sinalo Kayla Ayabonga Eliz'.split(' '),
      carib: 'Shemaine Deandra Stafanie Chedean Aaliyah Kycia Afy Karishma Shabika Mandy Jannillea Qiana Zaida Rashada Shamilia Chinelle Kyshona Tremayne Cherry-Ann Sheneta Britney Djenaba Natasha Aaliyah Kia Jahzara Shakera Ashmini Naijanni Lena'.split(' '),
      euro: 'Sanne Lotte Fenna Iris Eva Julia Laura Noor Lieke Roos Femke Marit Anouk Maud Isa Sophie Mila Elin Hanna Maja Klara Emma Nina Sara Lea Alina Petra Mara Greta Ines'.split(' ')
    };
    const REGION = { IND: 'asia', PAK: 'asia', SL: 'asia', BAN: 'asia', AFG: 'asia', NEP: 'asia', UAE: 'asia', OMA: 'asia', ENG: 'anglo', AUS: 'anglo', NZL: 'anglo', IRE: 'anglo', SCO: 'anglo', CAN: 'anglo', USA: 'anglo', PNG: 'anglo', RSA: 'africa', ZIM: 'africa', NAM: 'africa', WI: 'carib', NED: 'euro' };
    // [role letter, bowling type] for the 16-player pool: a balanced squad
    const MIX = [['B', 's'], ['B', 's'], ['B', 's'], ['B', 's'], ['B', 's'], ['K', ''], ['K', ''], ['A', 'm'], ['A', 's'], ['A', 'f'], ['W', 'f'], ['W', 'f'], ['W', 'f'], ['W', 's'], ['W', 's'], ['W', 'm']];
    const depth = [];
    teams.filter(t => (t.cat === 'MEN' || t.cat === 'WOMEN') && !t.gen).forEach(par => {
      const code = par.id.replace(/^W_/, '').replace(/W$/, ''), rg = REGION[code] || REGION[par.id] || 'anglo', women = !!par.women;
      const top = par.players.map(p => p.role === 'BWL' ? p.bowl : p.role === 'AR' ? (p.bat + p.bowl) / 2 + 6 : p.bat).sort((x, y) => y - x).slice(0, 11);
      const lvl = top.reduce((x, y) => x + y, 0) / (top.length || 1);
      [['A', 'A team', REAL_DEPTH[par.id + '_A'] ? 'A teams (real squad, Cricinfo)' : 'A teams (generated: domestic first-class / club level)', lvl - 15, 0.9], ['U19', 'Under-19', 'Under-19 teams (generated)', lvl - 27, 0.6]].forEach(([k, label, group, base, spread]) => {
        const real = REAL_DEPTH[par.id + '_' + k];
        const names = new Set(), players = real ? parsePlayers(real.p).map(q => { const pre = real.women ? 'W_' : 'M_', existed = !!shared[pre + norm(q.name)], pp = sharedPlayer(pre, q.name, q.rt, base, 1, par.id); if (!existed) { pp.pool = 'A'; pp.real = true; } if (q.rt[0] === 'K') pp.keeper = true; return pp; }) : MIX.map(([r, ty], i) => {
          let nm, n = 0;
          do { let h = hash(par.id + k + i + '-' + n++); h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = (Math.imul(h ^ (h >>> 13), 3266489909) ^ (h >>> 16)) >>> 0; const fl = women ? WF[rg] : NM[rg][0], sl = NM[rg][1]; nm = fl[h % fl.length] + ' ' + sl[(h >>> 9) % sl.length].replace(/_/g, ' '); } while (names.has(nm) && n < 60);
          names.add(nm);
          const j = jit(par.id + k + nm, 5) * spread, role = ROLE[r];
          const bat = role === 'BWL' ? 12 + Math.abs(jit(nm, 3)) : role === 'AR' ? base - 4 + j : role === 'WK' ? base - 2 + j : base + 2 + j - i * 0.6;
          const bowl = role === 'BWL' ? base + 3 + j : role === 'AR' ? base - 2 + j : role === 'BAT' ? (ty ? 22 : 0) : 0;
          const p = { id: par.id + '_' + k + '_' + (i + 1), name: nm, nation: par.id, role, bat: Math.max(8, Math.round(bat)), bowl: role === 'BWL' || role === 'AR' ? Math.max(48, Math.round(bowl)) : Math.max(0, Math.round(bowl)), type: role === 'WK' ? '' : ty, gen: true, pool: k };
          if (role === 'WK') p.keeper = true;
          return p;
        });
        depth.push({ id: par.id + '_' + k, name: par.name + ' ' + label.replace('Under-19', 'U19'), color: par.color, cat: par.cat, group, women, assoc: true, gen: true, realSquad: !!real, src: real ? real.src : '', youth: k, parent: par.id, players });
      });
    });
    return teams.concat(depth);
  }
  const api = { buildAll, LEAGUES, LEFT_BATTERS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CricketData2 = api;
})(typeof window !== 'undefined' ? window : globalThis);
