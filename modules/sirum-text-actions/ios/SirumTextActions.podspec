Pod::Spec.new do |s|
  s.name = 'SirumTextActions'
  s.version = '1.0.0'
  s.summary = 'Installed text lookup actions for Sirum'
  s.description = s.summary
  s.author = 'Sirum'
  s.homepage = 'https://github.com/Jethan-B4/Project-Sirum'
  s.license = 'MIT'
  s.platform = :ios, '16.4'
  s.source = { :git => s.homepage + '.git' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
end
