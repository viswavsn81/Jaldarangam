# Regenerates ios/Jaladarangam.xcodeproj (run on any OS): gem install xcodeproj; ruby tools/gen_xcodeproj.rb ios
require 'xcodeproj'
root = ARGV[0]
path = File.join(root, 'Jaladarangam.xcodeproj')
FileUtils.rm_rf(path)
project = Xcodeproj::Project.new(path)
target = project.new_target(:application, 'Jaladarangam', :ios, '16.0')

group = project.main_group.new_group('Jaladarangam', 'Jaladarangam')
srcs = %w[AppDelegate.swift PlayerViewController.swift].map { |f| group.new_reference(f) }
target.add_file_references(srcs)
assets = group.new_reference('Assets.xcassets')
target.resources_build_phase.add_file_reference(assets)
group.new_reference('Info.plist')

script = target.new_shell_script_build_phase('Bundle the web page')
script.shell_script = <<~SH
  # Copy the web instrument (the repo root, one level up) into the app as "web",
  # used when the phone is offline. Online, the app loads GitHub Pages instead.
  set -e
  SRC="${SRCROOT}/.."
  DST="${TARGET_BUILD_DIR}/${UNLOCALIZED_RESOURCES_FOLDER_PATH}/web"
  mkdir -p "$DST"
  rsync -a --delete --exclude ".DS_Store" --exclude "PROVENANCE.md" \\
    "$SRC/index.html" "$SRC/manifest.webmanifest" "$SRC/icons" "$SRC/samples" "$DST/"
SH
script.always_out_of_date = '1'
# run after resources are copied
target.build_phases.delete(script)
target.build_phases << script

target.build_configurations.each do |c|
  s = c.build_settings
  s['PRODUCT_NAME'] = 'Jaladarangam'
  s['PRODUCT_BUNDLE_IDENTIFIER'] = 'io.github.viswavsn81.jaladarangam'
  s['INFOPLIST_FILE'] = 'Jaladarangam/Info.plist'
  s['GENERATE_INFOPLIST_FILE'] = 'NO'
  s['MARKETING_VERSION'] = '0.16.0'
  s['CURRENT_PROJECT_VERSION'] = '2'
  s['SWIFT_VERSION'] = '5.0'
  s['TARGETED_DEVICE_FAMILY'] = '1,2'
  s['IPHONEOS_DEPLOYMENT_TARGET'] = '16.0'
  s['ASSETCATALOG_COMPILER_APPICON_NAME'] = 'AppIcon'
  s['CODE_SIGN_STYLE'] = 'Automatic'
  s['DEVELOPMENT_TEAM'] = ''
  s['ENABLE_USER_SCRIPT_SANDBOXING'] = 'NO'
  s['LD_RUNPATH_SEARCH_PATHS'] = ['$(inherited)', '@executable_path/Frameworks']
  s['SUPPORTS_MACCATALYST'] = 'NO'
  s['SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD'] = 'NO'
end
project.build_configurations.each { |c| c.build_settings['ENABLE_USER_SCRIPT_SANDBOXING'] = 'NO' }
project.save

scheme = Xcodeproj::XCScheme.new
scheme.configure_with_targets(target, nil, launch_target: true)
scheme.save_as(path, 'Jaladarangam', true)
puts "saved #{path}"
