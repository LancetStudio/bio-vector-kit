// Fast zero-dependency bilingual (Chinese + English) biomedical SVG catalog search engine.
// Features word-boundary matching for short biomedical abbreviations (T-cell, B-cell, DC, NK, ER),
// exact-vs-related Chinese translation weighting, O(1) ID lookup, mtime cache invalidation,
// and default exclusion of copyleft CC-BY-SA assets (opt-in via includeShareAlike).

import { existsSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { getCatalogPath, getCoreAssetsDir, PKG_ROOT } from './paths.mjs';

// Structured Chinese -> English biomedical concept map:
// `exact` = direct translations (high weight); `related` = broader/adjacent concepts (lower weight).
const ZH_TO_EN = {
  // Cells & cell death / states
  '细胞': { exact: ['cell', 'cells'], related: [] },
  '细胞膜': { exact: ['cell membrane', 'plasma membrane', 'lipid bilayer', 'membrane'], related: ['phospholipid', 'bilayer'] },
  '磷脂双分子层': { exact: ['phospholipid bilayer', 'lipid bilayer', 'bilayer'], related: ['membrane', 'phospholipid'] },
  '磷脂': { exact: ['phospholipid', 'lipid bilayer'], related: ['bilayer', 'membrane'] },
  '细胞核': { exact: ['nucleus', 'cell nucleus'], related: ['nuclear', 'chromatin'] },
  '核孔复合物': { exact: ['nuclear pore', 'nuclear pore complex'], related: ['mrna export', 'nucleus'] },
  '核孔': { exact: ['nuclear pore'], related: ['nucleus', 'mrna export'] },
  '线粒体': { exact: ['mitochondria', 'mitochondrion'], related: [] },
  '受损线粒体': { exact: ['damaged mitochondria', 'damaged mitochondrion'], related: ['mitochondria', 'ros', 'ferroptosis'] },
  '内质网': { exact: ['endoplasmic reticulum'], related: ['er'] },
  '高尔基体': { exact: ['golgi', 'golgi apparatus'], related: [] },
  '溶酶体': { exact: ['lysosome'], related: [] },
  '外泌体': { exact: ['exosome'], related: ['extracellular vesicle', 'vesicle'] },
  '囊泡': { exact: ['vesicle'], related: ['endosome', 'exosome', 'mvb'] },
  '核糖体': { exact: ['ribosome'], related: ['translation'] },
  '过氧化物酶体': { exact: ['peroxisome'], related: ['ros', 'metabolism'] },
  '中心体': { exact: ['centrosome', 'centriole'], related: ['spindle', 'mitosis'] },
  '内体': { exact: ['endosome', 'early endosome'], related: ['vesicle', 'trafficking'] },
  '多泡体': { exact: ['multivesicular body', 'mvb'], related: ['exosome', 'vesicle'] },
  '脂滴': { exact: ['lipid droplet'], related: ['fat', 'metabolism'] },
  '微管': { exact: ['microtubule', 'tubulin'], related: ['cytoskeleton'] },
  '微丝': { exact: ['actin', 'microfilament'], related: ['filament', 'cytoskeleton'] },
  '肌动蛋白': { exact: ['actin', 'actin microfilament'], related: ['filament', 'cytoskeleton'] },
  '肿瘤干细胞': { exact: ['cancer stem cell', 'csc'], related: ['tumor initiating', 'stem cell'] },
  '循环肿瘤细胞': { exact: ['circulating tumor cell', 'ctc'], related: ['metastasis', 'tumor'] },
  '间充质干细胞': { exact: ['mesenchymal stem cell', 'msc'], related: ['stem cell', 'progenitor'] },
  '造血干细胞': { exact: ['hematopoietic stem cell', 'hsc'], related: ['stem cell', 'bone marrow'] },
  '干细胞': { exact: ['stem cell', 'msc', 'hsc'], related: ['pluripotent', 'progenitor'] },
  '肿瘤': { exact: ['tumor', 'tumour', 'cancer'], related: ['carcinoma', 'oncology', 'neoplasm'] },
  '癌': { exact: ['cancer', 'tumor', 'carcinoma'], related: ['oncology'] },
  '乳腺': { exact: ['breast', 'mammary'], related: ['breast cancer'] },
  '骨': { exact: ['bone', 'femur', 'skeleton'], related: ['osteoblast', 'osteoclast', 'marrow'] },
  '骨小梁': { exact: ['trabecular bone', 'bone', 'trabecula'], related: ['osteoblast', 'osteoclast', 'marrow', 'femur'] },
  '骨髓腔': { exact: ['bone marrow', 'marrow cavity'], related: ['femur', 'hematopoietic'] },
  '骨髓': { exact: ['bone marrow', 'marrow'], related: ['bone', 'hematopoietic'] },
  '成骨细胞': { exact: ['osteoblast'], related: ['osteocyte', 'bone'] },
  '破骨细胞': { exact: ['osteoclast'], related: ['bone', 'resorption'] },
  '骨细胞': { exact: ['osteocyte'], related: ['osteoblast', 'bone'] },
  '软骨细胞': { exact: ['chondrocyte'], related: ['cartilage', 'lacuna'] },
  '软骨': { exact: ['cartilage'], related: ['chondrocyte', 'joint'] },
  '心肌细胞': { exact: ['cardiomyocyte'], related: ['heart muscle', 'cardiac'] },
  '平滑肌细胞': { exact: ['smooth muscle', 'smooth muscle cell'], related: ['myocyte', 'vascular'] },
  '肝细胞': { exact: ['hepatocyte'], related: ['liver cell', 'hepatic'] },
  '周细胞': { exact: ['pericyte'], related: ['capillary', 'bbb', 'vascular'] },
  '巨核细胞': { exact: ['megakaryocyte'], related: ['platelet', 'bone marrow'] },
  '柱状上皮': { exact: ['columnar epithelium', 'enterocyte'], related: ['epithelial', 'microvilli'] },
  '鳞状上皮': { exact: ['squamous epithelium'], related: ['epithelial', 'barrier'] },
  '缝隙连接': { exact: ['gap junction', 'connexin'], related: ['channel', 'junction', 'pore'] },
  '半通道': { exact: ['hemichannel', 'connexon'], related: ['cx43', 'channel'] },
  '蛋白酶体': { exact: ['proteasome', '20s proteasome'], related: ['ubiquitin', 'degradation', 'protein'] },
  '免疫突触': { exact: ['immunological synapse', 'immune synapse', 'tcr', 'mhc'], related: ['t cell', 'receptor', 'synapse'] },
  '免疫检查点': { exact: ['checkpoint', 'pd-1', 'pd-l1'], related: ['ctla-4', 'exhaustion'] },
  '检查点': { exact: ['checkpoint'], related: ['pd-1', 'pd-l1', 'ctla-4'] },
  '植物细胞': { exact: ['plant cell'], related: ['chloroplast', 'vacuole', 'plant', 'leaf'] },
  '叶片': { exact: ['leaf', 'leaves'], related: ['plant', 'chloroplast', 'foliage', 'mesophyll'] },
  '作物': { exact: ['crop', 'plant', 'rice', 'wheat'], related: ['cereal', 'grain', 'leaf', 'arabidopsis'] },
  '水稻': { exact: ['rice', 'cereal crop'], related: ['crop', 'wheat', 'grain', 'plant'] },
  '小麦': { exact: ['wheat', 'cereal crop'], related: ['crop', 'rice', 'grain', 'plant'] },
  '拟南芥': { exact: ['arabidopsis'], related: ['model plant', 'plant'] },
  '叶绿体': { exact: ['chloroplast'], related: ['photosynthesis', 'thylakoid', 'plant'] },
  '根系': { exact: ['root', 'root system'], related: ['rhizosphere', 'plant'] },

  // Immunology
  '免疫': { exact: ['immune', 'immunology'], related: ['leukocyte', 'lymphocyte'] },
  '巨噬细胞': { exact: ['macrophage'], related: ['monocyte', 'phagocyte', 'tam'] },
  '树突状细胞': { exact: ['dendritic cell', 'dendritic'], related: ['dc', 'apc'] },
  '滤泡树突状细胞': { exact: ['follicular dendritic', 'fdc'], related: ['germinal center', 'dendritic'] },
  '朗格汉斯细胞': { exact: ['langerhans', 'skin dendritic'], related: ['dc', 'dendritic'] },
  '中性粒细胞诱捕网': { exact: ['netosis', 'nets'], related: ['neutrophil', 'innate immunity'] },
  '诱捕网': { exact: ['netosis', 'nets'], related: ['neutrophil'] },
  '中性粒细胞': { exact: ['neutrophil'], related: ['granulocyte', 'pmn'] },
  '嗜酸性粒细胞': { exact: ['eosinophil'], related: ['granulocyte', 'allergy'] },
  '嗜碱性粒细胞': { exact: ['basophil'], related: ['granulocyte', 'leukocyte'] },
  '肥大细胞': { exact: ['mast cell'], related: ['histamine', 'allergy', 'degranulation'] },
  '单核细胞': { exact: ['monocyte'], related: ['myeloid', 'leukocyte'] },
  '浆细胞': { exact: ['plasma cell'], related: ['antibody secreting', 'b cell'] },
  '髓源抑制细胞': { exact: ['mdsc', 'suppressor cell'], related: ['myeloid', 'tme'] },
  '固有淋巴细胞': { exact: ['ilc', 'innate lymphoid'], related: ['mucosal immunity'] },
  '肿瘤浸润淋巴细胞': { exact: ['til', 'tumor infiltrating lymphocyte'], related: ['ctl', 'cytotoxicity'] },
  '淋巴细胞': { exact: ['lymphocyte'], related: ['t cell', 'b cell'] },
  '调节性t细胞': { exact: ['treg', 'regulatory t cell'], related: ['foxp3', 'immunosuppression', 't cell'] },
  '辅助t细胞': { exact: ['helper t cell', 'cd4'], related: ['th cell', 't cell'] },
  '记忆t细胞': { exact: ['memory t cell'], related: ['tcm', 'tem', 't cell'] },
  '耗竭t细胞': { exact: ['exhausted t cell'], related: ['cd8', 't cell', 'dysfunctional'] },
  'car-t细胞': { exact: ['car-t', 'car t cell'], related: ['chimeric antigen receptor', 'cell therapy'] },
  't细胞': { exact: ['t cell', 't-cell', 't_cell', 'tcell'], related: ['cd8', 'cd4', 'cytotoxic', 'lymphocyte'] },
  'b细胞': { exact: ['b cell', 'b-cell', 'b_cell', 'bcell'], related: ['plasma cell', 'lymphocyte'] },
  'nk细胞': { exact: ['nk cell', 'natural killer'], related: ['nk', 'killer', 'lymphocyte'] },
  '吞噬': { exact: ['phagocytosis', 'efferocytosis'], related: ['macrophage', 'engulfment'] },
  '红细胞': { exact: ['erythrocyte', 'red blood cell'], related: ['rbc', 'blood'] },
  '血小板': { exact: ['platelet', 'thrombocyte'], related: ['coagulation'] },
  '血管生成': { exact: ['angiogenesis'], related: ['vegf', 'blood vessel', 'sprouting'] },
  '血管支架': { exact: ['stent', 'coronary'], related: ['artery', 'angioplasty'] },
  '动脉粥样硬化': { exact: ['atherosclerosis', 'plaque'], related: ['artery', 'vessel'] },
  '毛细血管': { exact: ['capillary', 'capillary bed'], related: ['microcirculation', 'vessel'] },
  '血栓': { exact: ['blood clot', 'thrombus'], related: ['fibrin', 'coagulation'] },
  '凝血': { exact: ['coagulation', 'blood clot', 'fibrin'], related: ['thrombus', 'platelet'] },
  '血管': { exact: ['blood vessel', 'vessel'], related: ['artery', 'vein', 'capillary', 'endothelial', 'vascular'] },
  '内皮细胞': { exact: ['endothelial cell', 'endothelial'], related: ['endothelium', 'vessel'] },
  '上皮间质转化': { exact: ['emt', 'epithelial to mesenchymal'], related: ['metastasis', 'epithelial', 'mesenchymal'] },
  '上皮细胞': { exact: ['epithelial cell', 'epithelial'], related: ['epithelium'] },
  '成纤维细胞': { exact: ['fibroblast'], related: ['caf', 'stroma'] },

  // Neuroscience
  '神经元': { exact: ['neuron', 'pyramidal neuron'], related: ['nerve', 'axon', 'dendrite', 'synapse'] },
  '星形胶质细胞': { exact: ['astrocyte'], related: ['glia', 'cns', 'bbb'] },
  '星形胶质': { exact: ['astrocyte'], related: ['glia', 'cns', 'bbb'] },
  '小胶质细胞': { exact: ['microglia'], related: ['cns', 'neuroimmune', 'neuroinflammation'] },
  '小胶质': { exact: ['microglia'], related: ['cns', 'neuroimmune', 'neuroinflammation'] },
  '少突胶质细胞': { exact: ['oligodendrocyte'], related: ['myelin', 'axon', 'cns'] },
  '少突胶质': { exact: ['oligodendrocyte'], related: ['myelin', 'axon', 'cns'] },
  '施万细胞': { exact: ['schwann cell'], related: ['myelin', 'pns'] },
  '突触': { exact: ['synapse', 'chemical synapse'], related: ['neurotransmitter', 'presynaptic', 'postsynaptic'] },
  '血脑屏障': { exact: ['blood brain barrier', 'bbb'], related: ['capillary', 'astrocyte'] },
  '脊髓': { exact: ['spinal cord'], related: ['grey matter', 'cns'] },
  '大脑': { exact: ['brain'], related: ['cerebrum', 'cortex', 'neuro'] },
  '脑': { exact: ['brain'], related: ['neuro', 'cortex'] },

  // Anatomy & Organs
  '心脏': { exact: ['heart'], related: ['cardiac', 'cardiovascular'] },
  '心': { exact: ['heart'], related: ['cardiac'] },
  '肺泡': { exact: ['alveoli', 'pulmonary alveoli'], related: ['lung', 'respiratory'] },
  '肺': { exact: ['lung', 'lungs'], related: ['pulmonary', 'alveoli', 'respiratory'] },
  '肝': { exact: ['liver'], related: ['hepatic', 'hepatocyte'] },
  '肝脏': { exact: ['liver'], related: ['hepatic', 'hepatocyte'] },
  '肾上腺': { exact: ['adrenal', 'adrenal gland'], related: ['endocrine', 'cortisol'] },
  '肾单位': { exact: ['nephron'], related: ['glomerulus', 'tubule', 'kidney'] },
  '肾小球': { exact: ['glomerulus', 'nephron'], related: ['kidney', 'renal'] },
  '肾': { exact: ['kidney'], related: ['renal', 'nephron'] },
  '肾脏': { exact: ['kidney'], related: ['renal', 'nephron'] },
  '膀胱': { exact: ['bladder', 'urinary bladder'], related: ['urinary', 'urology'] },
  '肠绒毛': { exact: ['villi', 'intestinal villi'], related: ['intestine', 'gut barrier'] },
  '肠道菌群': { exact: ['microbiota', 'microbiome', 'gut bacteria'], related: ['commensal', 'gut'] },
  '肠': { exact: ['intestine', 'gut', 'colon'], related: ['bowel', 'villi', 'digestive'] },
  '胃': { exact: ['stomach'], related: ['gastric'] },
  '消化道': { exact: ['gi tract', 'esophagus'], related: ['digestive system', 'stomach'] },
  '胰岛': { exact: ['islet', 'pancreatic islet'], related: ['beta cell', 'insulin', 'diabetes'] },
  '胰腺': { exact: ['pancreas'], related: ['pancreatic', 'islet'] },
  '胆囊': { exact: ['gallbladder'], related: ['bile', 'biliary'] },
  '脾': { exact: ['spleen'], related: ['splenic'] },
  '脾脏': { exact: ['spleen'], related: ['splenic'] },
  '胸腺': { exact: ['thymus'], related: ['lymphoid organ', 't cell maturation'] },
  '淋巴结': { exact: ['lymph node'], related: ['lymph', 'lymphatic'] },
  '甲状腺': { exact: ['thyroid', 'thyroid gland'], related: ['endocrine', 'trachea'] },
  '前列腺': { exact: ['prostate', 'prostate gland'], related: ['urology', 'prostate cancer'] },
  '子宫': { exact: ['uterus'], related: ['ovary', 'gynecology', 'reproductive'] },
  '卵巢': { exact: ['ovary', 'ovaries'], related: ['uterus', 'gynecology', 'reproductive'] },
  '胎盘': { exact: ['placenta'], related: ['umbilical cord', 'pregnancy'] },
  '皮肤': { exact: ['skin'], related: ['dermis', 'epidermis', 'hair follicle'] },
  '骨骼肌': { exact: ['skeletal muscle'], related: ['myofibril', 'sarcomere', 'muscle'] },
  '肌肉': { exact: ['muscle'], related: ['myocyte', 'skeletal'] },
  '肌腱': { exact: ['tendon'], related: ['collagen', 'ligament'] },
  '股骨': { exact: ['femur'], related: ['bone', 'skeleton'] },
  '膝关节': { exact: ['knee', 'knee joint'], related: ['joint', 'cartilage'] },
  '关节炎': { exact: ['arthritis', 'synovitis'], related: ['joint', 'inflammation'] },
  '脊柱': { exact: ['spine', 'vertebral column', 'vertebra'], related: ['disc', 'bone'] },
  '眼睛': { exact: ['eye'], related: ['retina', 'cornea', 'ophthalmology'] },
  '视网膜': { exact: ['retina', 'eye'], related: ['cornea', 'ophthalmology'] },
  '牙齿': { exact: ['tooth', 'molar tooth'], related: ['dental', 'enamel'] },
  '耳蜗': { exact: ['cochlea', 'inner ear'], related: ['auditory', 'vestibular'] },
  '鼻腔': { exact: ['nasal', 'nasal cavity'], related: ['airway', 'pharynx'] },
  '细胞外基质': { exact: ['ecm', 'extracellular matrix', 'collagen matrix'], related: ['collagen', 'stroma'] },
  '脂肪': { exact: ['adipose', 'adipocyte', 'fat'], related: [] },

  // Models, Organoids & Clinical
  '荷瘤小鼠': { exact: ['xenograft', 'tumor mouse'], related: ['subcutaneous tumor', 'mouse'] },
  '尾静脉注射': { exact: ['tail vein', 'iv injection'], related: ['mouse dosing', 'mouse'] },
  '裸鼠': { exact: ['nude mouse', 'xenograft'], related: ['immunodeficient', 'mouse'] },
  '黑鼠': { exact: ['c57bl6', 'black mouse'], related: ['mouse', 'mice'] },
  '小鼠': { exact: ['mouse', 'lab mouse', 'mice'], related: ['murine', 'rodent'] },
  '大鼠': { exact: ['rat'], related: ['rodent', 'wistar'] },
  '斑马鱼': { exact: ['zebrafish', 'danio rerio'], related: ['fish', 'model organism'] },
  '果蝇': { exact: ['drosophila', 'fruit fly'], related: ['fly', 'genetics'] },
  '线虫': { exact: ['c elegans', 'nematode'], related: ['worm'] },
  '类器官': { exact: ['organoid'], related: ['3d culture', 'crypt', 'pdo'] },
  '肿瘤球': { exact: ['tumor spheroid', 'spheroid'], related: ['3d tumor', 'organoid'] },
  '器官芯片': { exact: ['organ on chip', 'microfluidics'], related: ['chip'] },
  '人体': { exact: ['human', 'human body'], related: ['person', 'patient', 'anatomy'] },
  '临床队列': { exact: ['cohort', 'patient cohort'], related: ['patients', 'clinical trial'] },
  '患者': { exact: ['patient', 'human'], related: ['person', 'cohort'] },
  '采血管': { exact: ['blood tube', 'edta', 'blood collection'], related: ['plasma', 'serum'] },
  '输液袋': { exact: ['iv bag', 'infusion'], related: ['chemotherapy', 'clinical'] },
  '液体活检': { exact: ['liquid biopsy', 'ctdna'], related: ['blood drop', 'biomarker'] },
  '活检': { exact: ['biopsy', 'tissue biopsy'], related: ['core needle', 'tissue sample'] },
  '放疗': { exact: ['radiotherapy', 'radiation'], related: ['oncology'] },
  '核磁共振': { exact: ['mri', 'mri scanner'], related: ['ct', 'imaging', 'radiology'] },
  '核磁': { exact: ['mri', 'mri scanner'], related: ['ct', 'imaging', 'radiology'] },
  '吸入器': { exact: ['inhaler'], related: ['asthma', 'copd', 'pulmonary'] },
  '微针贴片': { exact: ['microneedle', 'microneedle patch'], related: ['transdermal', 'patch', 'drug delivery'] },
  '微针': { exact: ['microneedle'], related: ['transdermal', 'patch', 'drug delivery'] },

  // Microbiology
  '冠状病毒': { exact: ['coronavirus', 'sars-cov-2'], related: ['covid', 'virus'] },
  '噬菌体': { exact: ['bacteriophage', 'phage'], related: ['virus'] },
  '流感病毒': { exact: ['influenza', 'flu'], related: ['virus', 'rna virus'] },
  '艾滋病毒': { exact: ['hiv', 'retrovirus'], related: ['virus'] },
  '腺相关病毒': { exact: ['aav', 'aav viral vector'], related: ['viral vector', 'virus'] },
  '腺病毒': { exact: ['adenovirus'], related: ['viral vector', 'virus'] },
  '慢病毒': { exact: ['lentivirus'], related: ['viral vector', 'retrovirus'] },
  '病毒': { exact: ['virus', 'virion'], related: ['viral', 'coronavirus', 'hiv', 'phage', 'aav'] },
  '大肠杆菌': { exact: ['e coli', 'bacillus'], related: ['bacteria', 'microbe'] },
  '葡萄球菌': { exact: ['staphylococcus', 'cocci'], related: ['bacteria', 'gram positive'] },
  '链球菌': { exact: ['streptococcus', 'cocci'], related: ['bacteria', 'chain'] },
  '螺旋体': { exact: ['spirochete', 'borrelia'], related: ['bacteria'] },
  '细菌': { exact: ['bacteria', 'bacterium'], related: ['bacillus', 'coccus', 'microbe', 'e coli'] },
  '酵母': { exact: ['yeast', 'saccharomyces'], related: ['fungus', 'fungi'] },
  '真菌': { exact: ['fungus', 'fungi', 'yeast'], related: ['saccharomyces'] },
  '生物膜': { exact: ['biofilm', 'biofilm matrix'], related: ['eps', 'bacteria'] },
  '寄生虫': { exact: ['parasite', 'plasmodium'], related: ['malaria', 'toxoplasma'] },
  '疟原虫': { exact: ['plasmodium', 'malaria'], related: ['parasite'] },

  // Molecules, Receptors, Nanocarriers & Drugs
  '双特异性抗体': { exact: ['bispecific antibody', 'bsab'], related: ['antibody', 'immunotherapy'] },
  '双抗': { exact: ['bispecific antibody', 'bsab'], related: ['antibody', 'immunotherapy'] },
  '纳米抗体': { exact: ['nanobody', 'fab', 'vhh'], related: ['antibody fragment'] },
  '抗体': { exact: ['antibody', 'igg'], related: ['immunoglobulin', 'fab', 'mab'] },
  '单抗': { exact: ['antibody', 'mab', 'igg'], related: ['immunoglobulin'] },
  '免疫复合物': { exact: ['immune complex'], related: ['antibody', 'antigen'] },
  '炎症小体': { exact: ['inflammasome', 'nlrp3'], related: ['caspase-1', 'pyroptosis'] },
  '穿孔素': { exact: ['perforin'], related: ['granzyme', 'mac', 'pore'] },
  '颗粒酶': { exact: ['granzyme', 'gzmb'], related: ['perforin', 'cytotoxic'] },
  '细胞因子': { exact: ['cytokine'], related: ['chemokine', 'interleukin', 'ifn', 'tnf'] },
  '趋化因子': { exact: ['chemokine', 'cytokine'], related: ['interleukin'] },
  '共刺激': { exact: ['costimulation', 'cd80', 'cd28'], related: ['cd86', 't cell activation'] },
  '外排泵': { exact: ['efflux pump', 'abc transporter'], related: ['mdr1', 'drug resistance'] },
  '离子通道': { exact: ['ion channel'], related: ['channel', 'calcium', 'potassium'] },
  '受体': { exact: ['receptor'], related: ['gpcr', 'rtk', 'tcr', 'car', 'tlr', 'channel'] },
  '通道': { exact: ['channel', 'ion channel', 'pore'], related: ['transporter', 'pump', 'gap junction', 'connexin'] },
  '转录因子': { exact: ['transcription factor', 'tf'], related: ['promoter', 'gene regulation'] },
  '激酶': { exact: ['kinase'], related: ['phosphorylation', 'mapk', 'akt', 'erk'] },
  '泛素': { exact: ['ubiquitin'], related: ['ubiquitination', 'e3 ligase', 'degradation'] },
  '蛋白': { exact: ['protein'], related: ['enzyme', 'kinase', 'peptide', 'complex'] },
  '酶': { exact: ['enzyme'], related: ['kinase', 'protease', 'catalysis'] },
  '基因编辑': { exact: ['crispr', 'cas9', 'gene editing'], related: ['sgrna', 'dna'] },
  '基因': { exact: ['gene', 'dna'], related: ['rna', 'mrna', 'chromosome', 'crispr', 'plasmid'] },
  '双螺旋': { exact: ['dna', 'double helix'], related: ['helix', 'nucleic'] },
  '染色体': { exact: ['chromosome'], related: ['genome', 'dna', 'mitosis'] },
  '核小体': { exact: ['nucleosome'], related: ['histone', 'chromatin', 'epigenetics'] },
  '染色质': { exact: ['chromatin', 'nucleosome'], related: ['histone', 'epigenetics'] },
  '组蛋白': { exact: ['histone'], related: ['acetylation', 'methylation', 'epigenetics'] },
  '剪接体': { exact: ['spliceosome'], related: ['splicing', 'intron', 'pre-mrna'] },
  '甲基化': { exact: ['methylation', 'dna methylation'], related: ['epigenetics', 'cpg'] },
  '双链断裂': { exact: ['dna damage', 'dsb'], related: ['radiotherapy', 'repair'] },
  '信使rna': { exact: ['mrna'], related: ['rna', 'transcript'] },
  '转运rna': { exact: ['trna', 'transfer rna'], related: ['translation'] },
  '小干扰rna': { exact: ['sirna'], related: ['rnai', 'gene silencing'] },
  '环状rna': { exact: ['circrna', 'circular rna'], related: ['non-coding rna'] },
  '长链非编码rna': { exact: ['lncrna'], related: ['hairpin', 'rna structure'] },
  '质粒': { exact: ['plasmid'], related: ['vector', 'dna'] },
  '葡萄糖': { exact: ['glucose'], related: ['glycolysis', 'sugar', 'metabolism'] },
  '脂肪酸': { exact: ['fatty acid'], related: ['lipid', 'metabolism'] },
  '活性氧': { exact: ['ros', 'reactive oxygen species'], related: ['oxidative stress', 'free radical'] },
  '铁离子': { exact: ['iron', 'fe2+'], related: ['ferroptosis', 'metal ion'] },
  '疫苗': { exact: ['vaccine'], related: ['syringe', 'lnp', 'nanoparticle', 'vial'] },
  '脂质体': { exact: ['liposome'], related: ['nanocarrier', 'drug delivery', 'lipid'] },
  '胶束': { exact: ['micelle', 'polymeric micelle'], related: ['nanoparticle', 'drug delivery'] },
  '水凝胶': { exact: ['hydrogel'], related: ['biomaterial', 'scaffold', '3d culture'] },
  '纳米粒': { exact: ['nanoparticle', 'lipid nanoparticle'], related: ['liposome', 'lnp', 'micelle', 'gold nanoparticle'] },
  '药片': { exact: ['tablet', 'blister pack'], related: ['oral drug', 'pill'] },
  '药瓶': { exact: ['vial', 'pill bottle'], related: ['medicine', 'drug'] },
  '药物': { exact: ['drug', 'pill', 'capsule'], related: ['molecule', 'compound', 'medicine', 'chemotherapy'] },

  // Labware & Instruments
  '注射器': { exact: ['syringe'], related: ['needle', 'injection'] },
  '培养皿': { exact: ['petri dish', 'culture dish', 'dish'], related: ['plate', 'well', 'flask', 'agar'] },
  '培养瓶': { exact: ['culture flask', 't75'], related: ['cell culture', 'flask'] },
  '锥形瓶': { exact: ['erlenmeyer', 'flask'], related: ['glassware'] },
  '烧杯': { exact: ['beaker'], related: ['glassware', 'buffer'] },
  '孔板': { exact: ['well plate', '96-well', '6-well', 'microplate'], related: ['culture', 'assay'] },
  '离心管': { exact: ['falcon tube', 'centrifuge tube', 'microtube'], related: ['eppendorf', 'conical tube', 'tube'] },
  '冻存管': { exact: ['cryovial'], related: ['biobank', 'freezing', 'tube'] },
  '试管': { exact: ['test tube', 'microtube', 'tube'], related: ['eppendorf', 'falcon', 'centrifuge'] },
  '多道移液枪': { exact: ['multichannel pipette'], related: ['pipette', 'high throughput'] },
  '移液枪': { exact: ['pipette', 'micropipette'], related: ['pipet', 'multichannel pipette'] },
  '离心机': { exact: ['centrifuge', 'microcentrifuge'], related: ['spin'] },
  '酶标仪': { exact: ['plate reader', 'microplate reader'], related: ['elisa', 'absorbance', 'luminescence'] },
  '培养箱': { exact: ['co2 incubator', 'incubator'], related: ['cell culture'] },
  '生物安全柜': { exact: ['biosafety cabinet', 'hood'], related: ['laminar flow'] },
  '安全柜': { exact: ['biosafety cabinet', 'hood'], related: ['laminar flow'] },
  '电泳槽': { exact: ['electrophoresis', 'gel electrophoresis'], related: ['agarose gel', 'dna gel'] },
  '电泳': { exact: ['electrophoresis', 'gel electrophoresis'], related: ['agarose gel', 'dna gel', 'sds-page'] },
  '免疫印迹': { exact: ['western blot', 'wb'], related: ['sds-page', 'protein gel'] },
  '液氮罐': { exact: ['liquid nitrogen', 'dewar'], related: ['cryopreservation'] },
  '液氮': { exact: ['liquid nitrogen', 'dewar'], related: ['cryopreservation'] },
  '色谱柱': { exact: ['hplc', 'chromatography', 'column'], related: ['purification'] },
  '生物反应器': { exact: ['bioreactor', 'fermenter'], related: ['bioprocess'] },
  '细胞筛网': { exact: ['cell strainer'], related: ['filter', 'single cell'] },
  '透析卡': { exact: ['dialysis', 'dialysis cassette'], related: ['protein purification'] },
  '混匀仪': { exact: ['vortex', 'mixer'], related: ['labware'] },
  '手术剪': { exact: ['scissors', 'surgical', 'forceps'], related: ['surgery', 'dissection'] },
  '镊子': { exact: ['forceps', 'surgical'], related: ['scissors', 'surgery', 'dissection'] },
  '电镜': { exact: ['electron microscope', 'tem'], related: ['cryo-em', 'microscope'] },
  '显微镜': { exact: ['microscope'], related: ['microscopy', 'confocal', 'lens', 'electron microscope'] },
  'pcr仪': { exact: ['pcr', 'qpcr', 'thermocycler'], related: ['amplification'] },
  '测序': { exact: ['sequencer', 'sequencing'], related: ['ngs', 'illumina', 'rna seq', 'sequencing reads'] },
  '流式细胞仪': { exact: ['flow cytometer', 'flow cytometry'], related: ['facs', 'cytometer'] },
  '流式分选': { exact: ['cell sorting', 'facs'], related: ['flow cytometry'] },
  '流式': { exact: ['flow cytometer', 'flow cytometry'], related: ['facs', 'cytometer', 'cell sorting'] },
  '质谱': { exact: ['mass spectrometer', 'mass spec', 'lc-ms'], related: ['spectrometer', 'proteomics', 'metabolomics'] },
  '切片': { exact: ['histology', 'tissue section', 'slide'], related: ['section', 'biopsy', 'pathology'] },

  // Processes & Cell Death
  '箭头': { exact: ['arrow'], related: ['pathway'] },
  '凋亡': { exact: ['apoptosis', 'apoptotic'], related: ['death', 'bleb'] },
  '铁死亡': { exact: ['ferroptosis'], related: ['iron', 'lipid peroxidation', 'ros', 'mitochondria'] },
  '焦亡': { exact: ['pyroptosis'], related: ['gasdermin', 'inflammasome', 'cell death'] },
  '坏死': { exact: ['necrosis', 'necroptosis'], related: ['rupture', 'cell death'] },
  '衰老细胞': { exact: ['senescent', 'senescence'], related: ['aging', 'sasp'] },
  '衰老': { exact: ['senescence', 'senescent'], related: ['aging', 'sasp'] },
  '有丝分裂': { exact: ['mitosis', 'cell division'], related: ['proliferation', 'anaphase'] },
  '自噬': { exact: ['autophagy', 'autophagosome'], related: ['lysosome'] },
  '内吞': { exact: ['endocytosis', 'clathrin'], related: ['uptake', 'vesicle'] },
  '胞吐': { exact: ['exocytosis'], related: ['secretion', 'degranulation', 'vesicle'] },
  '细胞迁移': { exact: ['migration', 'migrating cell'], related: ['metastasis', 'chemotaxis'] },
  '白细胞渗出': { exact: ['extravasation', 'diapedesis'], related: ['infiltration', 'leukocyte'] },

  // Omics & Bioinformatics
  '热图': { exact: ['heatmap'], related: ['transcriptomics', 'expression', 'rna-seq'] },
  '火山图': { exact: ['volcano plot'], related: ['deg', 'differential expression'] },
  '空间转录组': { exact: ['spatial transcriptomics', 'spatial omics'], related: ['visium'] },
  '单细胞聚类': { exact: ['umap', 'tsne', 'clustering'], related: ['scrna-seq', 'single cell'] },
  '微液滴': { exact: ['droplet', '10x', 'single cell droplet'], related: ['barcoding', 'single cell'] },
  '神经网络': { exact: ['neural network', 'ai', 'deep learning'], related: ['machine learning'] },
  '生存曲线': { exact: ['kaplan meier', 'survival curve'], related: ['prognosis'] },
  '箱线图': { exact: ['boxplot'], related: ['statistics', 'comparison'] },
};

const EN_PHRASE_ALIASES = {
  't cell': ['t cell', 't-cell', 't_cell', 'tcell', 't lymphocyte'],
  't-cell': ['t cell', 't-cell', 't_cell', 'tcell', 't lymphocyte'],
  'tcell': ['t cell', 't-cell', 't_cell', 'tcell', 't lymphocyte'],
  'b cell': ['b cell', 'b-cell', 'b_cell', 'bcell', 'b lymphocyte'],
  'b-cell': ['b cell', 'b-cell', 'b_cell', 'bcell', 'b lymphocyte'],
  'bcell': ['b cell', 'b-cell', 'b_cell', 'bcell', 'b lymphocyte'],
  'nk cell': ['nk cell', 'natural killer', 'nk-cell', 'nk_cell'],
  'nk-cell': ['nk cell', 'natural killer', 'nk-cell', 'nk_cell'],
  'nk': ['nk cell', 'natural killer', 'nk'],
  'dc': ['dendritic cell', 'dendritic'],
  'er': ['endoplasmic reticulum'],
  'tam': ['macrophage', 'tumor associated macrophage'],
  'bbb': ['blood brain barrier', 'bbb'],
  'facs': ['flow cytometer', 'flow cytometry', 'facs', 'cell sorting'],
  'crispr': ['crispr', 'cas9', 'gene editing'],
  'wb': ['western blot', 'wb'],
  'mri': ['mri', 'mri scanner'],
  'adc': ['adc', 'antibody drug conjugate'],
  'car-t': ['car-t', 'car t cell'],
  'treg': ['treg', 'regulatory t cell'],
  'lnp': ['lnp', 'lipid nanoparticle'],
  'aav': ['aav', 'aav viral vector'],
  'emt': ['emt', 'epithelial to mesenchymal'],
};

const EN_SYNONYMS = {
  tumor: ['tumour', 'cancer', 'carcinoma', 'oncology', 'neoplasm'],
  cancer: ['tumor', 'tumour', 'carcinoma', 'oncology'],
  macrophage: ['monocyte', 'phagocyte'],
  mitochondria: ['mitochondrion', 'mito'],
  mitochondrion: ['mitochondria', 'mito'],
  antibody: ['igg', 'immunoglobulin'],
  vessel: ['artery', 'vein', 'capillary', 'vascular', 'blood vessel'],
  mouse: ['mice', 'murine', 'rodent'],
  exosome: ['vesicle', 'extracellular vesicle'],
  dna: ['helix', 'nucleic', 'gene', 'chromosome'],
  rna: ['mrna', 'sirna', 'nucleic'],
  bone: ['femur', 'skeleton', 'osteoblast', 'osteoclast', 'marrow'],
  breast: ['mammary'],
  gut: ['intestine', 'colon', 'bowel'],
  brain: ['cortex', 'cerebrum', 'neuron'],
  lab: ['flask', 'beaker', 'pipette', 'microscope', 'tube', 'centrifuge'],
  crop: ['plant', 'plants', 'corn', 'wheat', 'rice', 'seedling', 'leaf', 'arabidopsis'],
  plant: ['leaf', 'seedling', 'arabidopsis', 'corn', 'chloroplast'],
  leaf: ['plant', 'leaves', 'foliage'],
  trabecula: ['bone', 'femur', 'marrow'],
  proteasome: ['ubiquitin', 'protein'],
};

let cachedCatalog = null;
let cachedMtime = 0;
let cachedCoreMtime = 0;
let cachedSourcePath = null;
let cachedIdMap = null;

function normSep(str) {
  return String(str || '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRe(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWordMatch(haystack, term) {
  if (!haystack || !term) return false;
  const re = new RegExp(`(?<![a-z0-9])${escapeRe(term)}(?![a-z0-9])`, 'i');
  return re.test(haystack);
}

function hasPrefixMatch(haystack, term) {
  if (!haystack || !term || term.length < 4 || term.includes(' ')) return false;
  const re = new RegExp(`(?<![a-z0-9])${escapeRe(term)}`, 'i');
  return re.test(haystack);
}

function hasInnerSubstring(haystack, term) {
  if (!haystack || !term || term.length < 5 || term.includes(' ')) return false;
  return haystack.includes(term);
}

export function inferStyleHint(item) {
  if (!item) return 'unverified';
  if (item.source === 'lancet-core' || item.styleTier === 'biorender-core') return 'biorender-core';
  if (item.hasRaster === true || item.vectorStatus === 'hybrid') return 'pseudo-3d';
  const nameAndId = `${item.name || ''} ${item.id || ''}`;
  if (item.source === 'togotv' || /(?:^|[\s_-])(?:3d|full[\s_-]?3d|render|realistic)(?:$|[\s_-])/i.test(nameAndId)) {
    return 'pseudo-3d';
  }
  if (
    item.vectorStatus === 'verified-vector' ||
    item.source === 'niaid-bioart' ||
    item.source === 'reactome' ||
    item.source === 'servier-smart' ||
    (item.source === 'bioicons' && /servier|smart/i.test(String(item.author || '')))
  ) {
    return 'clean-vector';
  }
  return 'unverified';
}

export function isShareAlikeLicense(lic) {
  return /BY-SA/i.test(String(lic || ''));
}

export function getBundledIndexPath() {
  return join(PKG_ROOT, 'index', 'catalog-index.json.gz');
}

function rebuildIdMap(catalog) {
  const m = new Map();
  for (const a of catalog.assets || []) {
    m.set(a.id, a);
  }
  cachedIdMap = m;
}

function computeCatalogStats(assets) {
  const bySource = {};
  const byCategory = {};
  const byLicense = {};
  const lancetCategories = {};
  let lancetTotal = 0;
  let lancetBundled = 0;
  let lancetFlagship = 0;
  let externalFallback = 0;
  let verifiedVector = 0;
  let unverified = 0;
  for (const a of assets) {
    bySource[a.source] = (bySource[a.source] || 0) + 1;
    byCategory[a.category] = (byCategory[a.category] || 0) + 1;
    const lic = String(a.license || 'UNKNOWN').toUpperCase();
    byLicense[lic] = (byLicense[lic] || 0) + 1;
    const status = a.vectorStatus || (a.hasRaster === true ? 'hybrid' : (a.hasRaster === false && a.bytes > 0 ? 'verified-vector' : 'unverified'));
    if (status === 'verified-vector') verifiedVector++;
    else if (status === 'unverified') unverified++;
    if (a.source === 'lancet-core') {
      lancetTotal++;
      if (a.flagshipPack === true) lancetFlagship++;
      else lancetBundled++;
      lancetCategories[a.category] = (lancetCategories[a.category] || 0) + 1;
    } else {
      externalFallback++;
    }
  }
  return {
    total: assets.length,
    verifiedVector,
    unverified,
    lancetCore: {
      total: lancetTotal,
      bundledOffline: lancetBundled,
      flagshipPack: lancetFlagship,
      categories: lancetCategories,
    },
    externalFallback,
    bySource,
    byCategory,
    byLicense,
  };
}

function loadBundledCoreManifest() {
  const manifestPath = join(getCoreAssetsDir(), 'manifest.json');
  if (!existsSync(manifestPath)) return { items: [], mtime: 0 };
  let mtime = 0;
  try { mtime = statSync(manifestPath).mtimeMs; } catch {}
  try {
    const parsed = JSON.parse(readFileSync(manifestPath, 'utf8'));
    const rawItems = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.assets) ? parsed.assets : []);
    const items = rawItems
      .filter((a) => a && typeof a.id === 'string' && a.id)
      .map((a) => {
        const isFlagship = a.flagshipPack === true;
        const isBundled = a.bundledCore === true || (!isFlagship && a.bundledCore !== false);
        return {
          ...a,
          source: a.source || 'lancet-core',
          bundledCore: isBundled,
          flagshipPack: isFlagship,
          styleTier: a.styleTier || 'biorender-core',
          hasRaster: a.hasRaster ?? false,
          vectorStatus: a.vectorStatus || 'verified-vector',
        };
      });
    return { items, mtime };
  } catch {
    return { items: [], mtime };
  }
}

function mergeWithBundledCore(baseCatalog) {
  const { items: coreItems, mtime: coreMtime } = loadBundledCoreManifest();
  if (coreItems.length === 0) {
    const assets = baseCatalog.assets || [];
    return {
      catalog: {
        ...baseCatalog,
        stats: computeCatalogStats(assets),
      },
      coreMtime,
    };
  }
  const seen = new Set();
  const merged = [];
  for (const c of coreItems) {
    if (!seen.has(c.id)) {
      seen.add(c.id);
      merged.push(c);
    }
  }
  for (const a of baseCatalog.assets || []) {
    if (a && a.id && !seen.has(a.id)) {
      seen.add(a.id);
      merged.push(a);
    }
  }
  const stats = computeCatalogStats(merged);
  return {
    catalog: {
      ...baseCatalog,
      stats,
      assets: merged,
    },
    coreMtime,
  };
}

export function loadCatalog(force = false) {
  const localPath = getCatalogPath();
  const bundled = getBundledIndexPath();
  const targetPath = existsSync(localPath) ? localPath : (existsSync(bundled) ? bundled : null);
  const coreManifestPath = join(getCoreAssetsDir(), 'manifest.json');

  let mtime = 0;
  if (targetPath) {
    try { mtime = statSync(targetPath).mtimeMs; } catch {}
  }
  let coreMtime = 0;
  if (existsSync(coreManifestPath)) {
    try { coreMtime = statSync(coreManifestPath).mtimeMs; } catch {}
  }

  if (!force && cachedCatalog && cachedSourcePath === targetPath && cachedMtime === mtime && cachedCoreMtime === coreMtime) {
    return cachedCatalog;
  }

  let baseCatalog;
  if (!targetPath) {
    baseCatalog = { version: 2, updatedAt: null, stats: { total: 0, bySource: {} }, assets: [] };
  } else if (targetPath === localPath) {
    baseCatalog = JSON.parse(readFileSync(localPath, 'utf8'));
  } else {
    const raw = gunzipSync(readFileSync(bundled)).toString('utf8');
    baseCatalog = JSON.parse(raw);
  }

  const mergedRes = mergeWithBundledCore(baseCatalog);
  cachedCatalog = mergedRes.catalog;
  cachedSourcePath = targetPath;
  cachedMtime = mtime;
  cachedCoreMtime = mergedRes.coreMtime;
  rebuildIdMap(cachedCatalog);
  return cachedCatalog;
}

export function updateCatalogAssetMeta(id, patch) {
  const rec = getAssetById(id);
  if (!rec || !patch) return null;
  if (patch.aspect !== undefined) rec.aspect = patch.aspect;
  if (patch.hasRaster !== undefined) rec.hasRaster = patch.hasRaster;
  if (patch.vectorStatus !== undefined) rec.vectorStatus = patch.vectorStatus;
  if (patch.viewBox !== undefined) rec.viewBox = patch.viewBox;
  return rec;
}

export function writeBundledIndex(assets, outPath = getBundledIndexPath()) {
  const bySource = {};
  const byCategory = {};
  const byLicense = {};
  let verifiedVector = 0;
  let unverified = 0;
  const slim = assets.map((a) => {
    bySource[a.source] = (bySource[a.source] || 0) + 1;
    byCategory[a.category] = (byCategory[a.category] || 0) + 1;
    const lic = String(a.license || 'UNKNOWN').toUpperCase();
    byLicense[lic] = (byLicense[lic] || 0) + 1;
    const status = a.vectorStatus || (a.hasRaster === true ? 'hybrid' : (a.hasRaster === false && a.bytes > 0 ? 'verified-vector' : 'unverified'));
    if (status === 'verified-vector') verifiedVector++;
    else if (status === 'unverified') unverified++;
    return {
      id: a.id,
      source: a.source,
      name: a.name,
      category: a.category,
      author: a.author,
      license: a.license,
      attribution: a.attribution,
      file: a.file,
      remoteUrl: a.remoteUrl,
      aspect: a.aspect ?? null,
      hasRaster: a.hasRaster ?? null,
      vectorStatus: status,
      tags: a.tags,
      description: a.description,
    };
  });
  const payload = {
    version: 2,
    updatedAt: new Date().toISOString(),
    mode: 'lazy-remote-index',
    stats: { total: slim.length, verifiedVector, unverified, bySource, byCategory, byLicense },
    assets: slim,
  };
  const tmp = `${outPath}.${process.pid}.tmp`;
  writeFileSync(tmp, gzipSync(JSON.stringify(payload), { level: 9 }));
  renameSync(tmp, outPath);
  return payload.stats;
}

export function saveCatalog(assets, meta = {}) {
  const bySource = {};
  const byCategory = {};
  const byLicense = {};
  let verifiedVector = 0;
  let unverified = 0;
  for (const a of assets) {
    bySource[a.source] = (bySource[a.source] || 0) + 1;
    byCategory[a.category] = (byCategory[a.category] || 0) + 1;
    const lic = String(a.license || 'UNKNOWN').toUpperCase();
    byLicense[lic] = (byLicense[lic] || 0) + 1;
    const status = a.vectorStatus || (a.hasRaster === true ? 'hybrid' : (a.hasRaster === false && a.bytes > 0 ? 'verified-vector' : 'unverified'));
    if (status === 'verified-vector') verifiedVector++;
    else if (status === 'unverified') unverified++;
  }
  const catalog = {
    version: 2,
    updatedAt: new Date().toISOString(),
    stats: {
      total: assets.length,
      verifiedVector,
      unverified,
      bySource,
      byCategory,
      byLicense,
    },
    ...meta,
    assets,
  };
  const dest = getCatalogPath();
  const tmp = `${dest}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(catalog, null, 2), 'utf8');
  renameSync(tmp, dest);
  const mergedRes = mergeWithBundledCore(catalog);
  cachedCatalog = mergedRes.catalog;
  cachedSourcePath = dest;
  try { cachedMtime = statSync(dest).mtimeMs; } catch { cachedMtime = Date.now(); }
  cachedCoreMtime = mergedRes.coreMtime;
  rebuildIdMap(cachedCatalog);
  return cachedCatalog;
}

function expandQuery(query) {
  const raw = String(query || '').trim().toLowerCase();
  const normalized = normSep(raw);
  const exactPhrases = new Set();
  const primary = new Set();
  const expanded = new Set();

  if (normalized) exactPhrases.add(normalized);

  // Check whole-query biomedical phrase aliases (e.g. "T-cell", "B cell", "DC", "NK")
  if (EN_PHRASE_ALIASES[raw] || EN_PHRASE_ALIASES[normalized]) {
    const aliases = EN_PHRASE_ALIASES[raw] || EN_PHRASE_ALIASES[normalized];
    for (const a of aliases) {
      exactPhrases.add(normSep(a));
    }
  }

  // Match Chinese phrases (longest first)
  const zhKeys = Object.keys(ZH_TO_EN).sort((a, b) => b.length - a.length);
  let remaining = raw;
  let matchedZh = false;
  for (const k of zhKeys) {
    if (remaining.includes(k)) {
      matchedZh = true;
      const entry = ZH_TO_EN[k];
      for (const en of entry.exact) {
        const ne = normSep(en);
        exactPhrases.add(ne);
        primary.add(ne);
      }
      for (const rel of entry.related) {
        expanded.add(normSep(rel));
      }
      remaining = remaining.replaceAll(k, ' ');
    }
  }

  // Split remaining Latin/numeric tokens cleanly (avoid single-letter noise when exact phrase alias already handles it)
  const latinTokens = normSep(remaining).split(' ').filter(Boolean);
  const hasCompoundAlias = Boolean(EN_PHRASE_ALIASES[raw] || EN_PHRASE_ALIASES[normalized]);
  for (const tok of latinTokens) {
    if (tok.length >= 2) {
      if (!hasCompoundAlias) {
        primary.add(tok);
      } else {
        expanded.add(tok);
      }
      if (EN_PHRASE_ALIASES[tok]) {
        for (const a of EN_PHRASE_ALIASES[tok]) exactPhrases.add(normSep(a));
      }
      if (EN_SYNONYMS[tok]) {
        for (const syn of EN_SYNONYMS[tok]) expanded.add(normSep(syn));
      }
      if (tok.endsWith('s') && tok.length > 3) expanded.add(tok.slice(0, -1));
      else if (tok.length > 3) expanded.add(tok + 's');
    } else if (tok.length === 1 && !hasCompoundAlias && !matchedZh) {
      primary.add(tok);
    }
  }

  return {
    raw,
    normalized,
    exactPhrases: [...exactPhrases].filter(Boolean),
    primary: [...primary].filter(Boolean),
    expanded: [...expanded].filter((t) => t && !exactPhrases.has(t) && !primary.has(t)),
  };
}

export function searchCatalog(query, opts = {}) {
  const {
    source,
    category,
    license,
    style = 'all',
    includeExternal = false,
    pureVectorOnly = true,
    includeShareAlike = false,
    limit = 24,
    offset = 0,
  } = opts;

  const catalog = loadCatalog();
  const { raw, normalized, exactPhrases, primary, expanded } = expandQuery(query);
  const srcFilter = source ? String(source).trim().toLowerCase() : null;
  const catFilter = category ? String(category).toLowerCase() : null;
  const licFilter = license ? String(license).toLowerCase() : null;
  const styleMode = String(style || 'all').toLowerCase();

  // Default search lock: strictly search the 300 unified BioRender-style `lancet-core` library
  // unless `includeExternal === true` or an external `source` is explicitly requested.
  const explicitExternalSource = Boolean(srcFilter && srcFilter !== 'lancet-core');
  const lockToLancetCore = includeExternal !== true && !explicitExternalSource;
  const effectiveSrcFilter = srcFilter || (lockToLancetCore ? 'lancet-core' : null);
  const searchScope = srcFilter || (includeExternal === true ? 'all' : 'lancet-core');
  const externalFallbackCount =
    catalog.stats?.externalFallback ??
    catalog.assets.reduce((acc, a) => acc + (a.source !== 'lancet-core' ? 1 : 0), 0);

  let excludedShareAlike = 0;
  const scored = [];
  for (const item of catalog.assets) {
    if (effectiveSrcFilter && item.source.toLowerCase() !== effectiveSrcFilter) continue;
    if (pureVectorOnly && item.hasRaster === true) continue;
    if (!includeShareAlike && !licFilter && isShareAlikeLicense(item.license)) {
      excludedShareAlike++;
      continue;
    }
    if (catFilter && !item.category.toLowerCase().includes(catFilter)) continue;
    if (licFilter && !String(item.license || '').toLowerCase().includes(licFilter)) continue;

    const styleHint = inferStyleHint(item);
    const isCore = item.source === 'lancet-core' || item.styleTier === 'biorender-core';

    if (!raw) {
      let baseScore = 1;
      if (isCore) {
        baseScore += styleMode === 'biorender' ? 12 : 6;
      } else if (styleMode === 'biorender') {
        if (styleHint === 'clean-vector') baseScore += 4;
        else if (styleHint === 'pseudo-3d') baseScore -= 0.5;
      }
      scored.push({ item, styleHint, score: baseScore });
      continue;
    }

    const nameNorm = normSep(item.name);
    const idLow = (item.id || '').toLowerCase();
    const idNorm = normSep(idLow);
    const catNorm = normSep(item.category);
    const rawTags = item.tags || [];
    const tagNorm = normSep(rawTags.join(' '));
    const descNorm = normSep(item.description);
    const fullNorm = `${idNorm} ${nameNorm} ${catNorm} ${tagNorm} ${descNorm}`;

    const corePrimaryTags = isCore ? new Set(rawTags.slice(0, 2).map(normSep).filter(Boolean)) : null;
    const coreAllTags = isCore ? new Set(rawTags.map((t) => String(t || '').trim().toLowerCase()).filter(Boolean)) : null;
    const isCoreCanonical = Boolean(
      isCore && (
        corePrimaryTags.has(normalized) ||
        coreAllTags.has(raw) ||
        exactPhrases.some((ph) => corePrimaryTags.has(ph))
      )
    );

    let score = 0;
    if (nameNorm === normalized || idLow === raw || isCoreCanonical) {
      score += 120;
    }

    // Exact phrase & exact biomedical translation hits (whole-word boundaries heavily prioritized)
    let exactHit = false;
    for (const ph of exactPhrases) {
      if (nameNorm === ph || (isCore && corePrimaryTags.has(ph))) {
        score += 100;
        exactHit = true;
      } else if (hasWordMatch(nameNorm, ph)) {
        score += 68;
        exactHit = true;
      } else if (hasWordMatch(tagNorm, ph) || hasWordMatch(idNorm, ph)) {
        score += 38;
        exactHit = true;
      } else if (hasWordMatch(descNorm, ph)) {
        score += 20;
      } else if (hasPrefixMatch(nameNorm, ph)) {
        score += 34;
        exactHit = true;
      } else if (hasPrefixMatch(tagNorm, ph) || hasPrefixMatch(idNorm, ph)) {
        score += 18;
      } else if (hasInnerSubstring(nameNorm, ph)) {
        score += 6;
      }
    }

    // Individual primary terms: full word boundary >> word-prefix >> mid-word substring
    let primaryHits = 0;
    for (const tok of primary) {
      if (nameNorm === tok || (isCore && corePrimaryTags.has(tok))) { score += 55; primaryHits++; }
      else if (hasWordMatch(nameNorm, tok)) { score += 30; primaryHits++; }
      else if (hasWordMatch(tagNorm, tok)) { score += 18; primaryHits++; }
      else if (hasWordMatch(catNorm, tok)) { score += 14; primaryHits++; }
      else if (hasWordMatch(descNorm, tok)) { score += 8; primaryHits++; }
      else if (hasPrefixMatch(nameNorm, tok)) { score += 15; primaryHits++; }
      else if (hasPrefixMatch(tagNorm, tok) || hasPrefixMatch(catNorm, tok)) { score += 8; }
      else if (hasInnerSubstring(nameNorm, tok)) { score += 3; }
    }

    // Related / synonym hits (capped lower than exact translations so Macrophage beats Monocyte)
    let expScore = 0;
    for (const syn of expanded) {
      if (nameNorm === syn) expScore = Math.max(expScore, 16);
      else if (hasWordMatch(nameNorm, syn)) expScore = Math.max(expScore, 12);
      else if (hasWordMatch(catNorm, syn) || hasWordMatch(tagNorm, syn)) expScore = Math.max(expScore, 9);
      else if (hasWordMatch(fullNorm, syn)) expScore = Math.max(expScore, 6);
      else if (hasPrefixMatch(nameNorm, syn)) expScore = Math.max(expScore, 6);
    }
    score += expScore;

    if (score > 0) {
      if (primary.length > 1 && primaryHits >= primary.length) score += 22;
      if (exactHit) score += 15;

      // Built-in unified BioRender-style pure-vector core library priority boost
      if (isCore) {
        score += styleMode === 'biorender' ? 34 : 22;
        const firstTag = normSep(rawTags[0] || '');
        if (firstTag && (firstTag === normalized || exactPhrases.includes(firstTag))) {
          score += 6;
        }
      } else if (item.source === 'niaid-bioart') score += 3;
      else if (item.source === 'bioicons') score += 2.5;
      else if (item.source === 'togotv') score += 2;
      else if (item.source === 'reactome') score += 1.5;

      // Optional BioRender style ranking boost (kept modest so exact semantic matches stay first)
      if (!isCore && styleMode === 'biorender') {
        if (item.hasRaster === true || item.vectorStatus === 'hybrid') {
          score -= 14;
        } else if (styleHint === 'clean-vector') {
          score += item.vectorStatus === 'verified-vector' ? 9 : 6;
        } else if (styleHint === 'pseudo-3d') {
          score -= 8;
        }
        if (/\b(grey|gray|blackwhite|outline|wireframe)\b/i.test(nameNorm)) {
          score -= 5;
        }
      }
      scored.push({ item, styleHint, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.item.name.length - b.item.name.length || a.item.name.localeCompare(b.item.name));
  const totalMatches = scored.length;
  const slice = scored.slice(offset, offset + limit).map(({ item, styleHint, score }) => ({
    ...item,
    vectorStatus: item.vectorStatus || (item.hasRaster === true ? 'hybrid' : 'unverified'),
    styleHint,
    score: +score.toFixed(1),
  }));

  return {
    query,
    searchScope,
    externalFallbackCount,
    style: styleMode,
    expandedTerms: { exact: exactPhrases, primary, expanded: expanded.slice(0, 12) },
    totalCatalog: catalog.stats?.total || 0,
    excludedShareAlike,
    totalMatches,
    returned: slice.length,
    items: slice,
  };
}

export function getAssetById(id) {
  loadCatalog();
  return cachedIdMap ? (cachedIdMap.get(id) || null) : null;
}
