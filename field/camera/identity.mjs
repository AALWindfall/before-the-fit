// Bind the caution to the exact two derived CSVs, including later repeat workbooks.
const archive={
 d6d9f26919a9287b1e02e4397a3c755d1035fe6748f9e3d7e241f5dc8da9d037:10,
 '03d88ab0d6a5597e7de69753084c789c00caed0e5be5c467db8de41c862168a2':20,
};
export const archiveCycles=data=>archive[data?.returned?.csv||data?.csv]||0;
