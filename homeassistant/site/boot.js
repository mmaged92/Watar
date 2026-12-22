if(localStorage.getItem('watarLanguage')==='en'){
 document.documentElement.lang='en'
 document.dir='ltr'
 document.title='Watar | Oud practice'
 await import('./en-app.js')
}else await import('./app.js')
